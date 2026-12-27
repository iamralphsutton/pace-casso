"use client";

import { useEffect, useState } from "react";
import { canShareGpx, saveFile, shareRouteFile } from "../lib/handOver";
import type { RouteFileKind } from "../lib/routeFile";
import { afterSaving, APP_NAME, deviceOf, SEND_APPS, sendPlan, type Device, type SendApp } from "../lib/sendSteps";

/** the app picked last time, so the next route is one tap */
const LAST_APP = "pacecasso:send-app";

type Props = {
  file: (kind: RouteFileKind) => File;
  /** the page to open on the other device; none = this route lives only in this browser */
  link?: string | null;
  /** the route was edited here, and the link opens it as it was before */
  changed?: boolean;
};

/**
 * "Send to my watch or app" (Dec 27): pick the app, get the right file and the
 * steps for the device in your hand. Replaces "GPX", "Garmin file" and "Share GPX",
 * which asked the runner to know which one their watch wants.
 */
export default function SendRoute({ file, link = null, changed = false }: Props) {
  const [device, setDevice] = useState<Device>("computer");
  const [app, setApp] = useState<SendApp | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** the file went to the phone's storage: say how it gets from there into the app */
  const [next, setNext] = useState<string[] | null>(null);
  useEffect(() => {
    setDevice(deviceOf(navigator.userAgent, navigator.maxTouchPoints > 1));
    try {
      const last = localStorage.getItem(LAST_APP);
      setApp(SEND_APPS.find((a) => a === last) ?? null);
    } catch {
      /* storage is off: they pick again */
    }
  }, []);

  const choose = (a: SendApp) => {
    setApp(a);
    setDone(null);
    setNext(null);
    try {
      localStorage.setItem(LAST_APP, a);
    } catch {
      /* not remembered, that's all */
    }
  };

  const get = async (kind: RouteFileKind) => {
    const f = file(kind);
    setNext(null);
    // a phone is asked for its share menu first; a browser that won't share a route saves it instead
    if (device !== "computer" && canShareGpx()) {
      const how = await shareRouteFile(f);
      setDone(how === "shared" ? "Sent!" : null);
      if (how === "saved" && app) setNext(afterSaving(app, device));
      return;
    }
    saveFile(f);
    const then = app ? afterSaving(app, device) : null;
    setNext(then);
    setDone(then ? null : `Downloading ${f.name}`);
  };

  const passLink = async () => {
    if (!link) return;
    const url = new URL(link, window.location.origin).href;
    if (device !== "computer" && typeof navigator.share === "function") {
      const failed = await navigator.share({ title: "My PaceCasso route", url }).then(
        () => false,
        (e: Error) => e.name !== "AbortError",
      );
      if (!failed) return;
    }
    const ok = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    );
    setDone(ok ? "Link copied. Send it to yourself." : url);
  };

  const plan = app ? sendPlan(app, device) : null;
  return (
    <div className="border-t border-pace-line bg-pace-warm px-4 py-3 text-sm text-pace-ink">
      <p className="font-semibold">Where do you want it?</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Your watch or app">
        {SEND_APPS.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={app === a}
            onClick={() => choose(a)}
            className={`min-h-10 rounded border px-3 py-2 font-bebas text-xs tracking-[0.1em] transition ${
              app === a ? "border-pace-blue bg-pace-blue text-white" : "border-pace-line bg-pace-white text-pace-ink hover:border-pace-blue"
            }`}
          >
            {APP_NAME[a]}
          </button>
        ))}
      </div>
      {plan ? (
        <>
          {plan.steps.length > 1 && plan.file ? (
            <ol className="mt-3 list-decimal space-y-1 pl-5 leading-relaxed">
              {plan.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 leading-relaxed">{plan.steps.join(" ")}</p>
          )}
          {plan.file ? (
            <button type="button" onClick={() => void get(plan.file)} className="pace-btn-primary mt-3 px-5 py-2 text-xs">
              Get the file
            </button>
          ) : link ? (
            <button type="button" onClick={() => void passLink()} className="pace-btn-primary mt-3 px-5 py-2 text-xs">
              {plan.go === "computer" ? "Send the link to my computer" : "Send the link to my phone"}
            </button>
          ) : (
            <button type="button" onClick={() => void get("gpx")} className="pace-btn-primary mt-3 px-5 py-2 text-xs">
              Get the file anyway
            </button>
          )}
          {!plan.file && link && changed ? <p className="mt-2 text-xs text-pace-muted">Your changes stay on this device. The link opens our version.</p> : null}
        </>
      ) : null}
      {next ? (
        <div role="status" className="mt-3 rounded border-l-4 border-pace-yellow bg-pace-white px-3 py-2 leading-relaxed">
          <p className="font-semibold">{next[0]}</p>
          {next[1] ? <p className="mt-1 text-xs text-pace-muted">{next[1]}</p> : null}
        </div>
      ) : null}
      {done ? (
        <p role="status" className="mt-2 break-words text-xs text-pace-muted">
          {done}
        </p>
      ) : null}
    </div>
  );
}
