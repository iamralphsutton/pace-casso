"use client";

import { useEffect, useState } from "react";
import { canShareGpx, saveFile, shareRouteFile } from "../lib/handOver";
import type { RouteFileKind } from "../lib/routeFile";
import type { StreetNames } from "../lib/streetNames";
import type { LatLng } from "../lib/turnCues";
import { useStreetNames } from "../lib/useStreetNames";
import { afterSaving, APP_NAME, deviceOf, SEND_APPS, sendPlan, type Device, type SendApp } from "../lib/sendSteps";

/** the app picked last time, so the next route is one tap */
const LAST_APP = "pacecasso:send-app";

type Props = {
  /** the route itself, to look up the streets its turns lead into */
  line: LatLng[];
  file: (kind: RouteFileKind, streets: StreetNames) => File;
  /** the page to open on the other device; none = this route lives only in this browser */
  link?: string | null;
  /** the route was edited here, and the link opens it as it was before */
  changed?: boolean;
};

/**
 * "Send to my watch or app": one button for the file, because it is the same GPX
 * for nearly all of them (Ralph, Dec 29: "do you need every phone and OS option
 * if they are all GPX files?"). The app is only picked for the steps; Garmin on
 * a computer then gets its own kind of file.
 */
export default function SendRoute({ line, file, link = null, changed = false }: Props) {
  const [device, setDevice] = useState<Device>("computer");
  const streets = useStreetNames(line);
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

  const choose = (a: SendApp | null) => {
    setApp(a);
    setDone(null);
    setNext(null);
    try {
      if (a) localStorage.setItem(LAST_APP, a);
      else localStorage.removeItem(LAST_APP);
    } catch {
      /* not remembered, that's all */
    }
  };

  const get = async (kind: RouteFileKind) => {
    const f = file(kind, streets ?? []);
    setNext(null);
    // a phone is asked for its share menu first; a browser that won't share a route saves it instead
    if (device !== "computer" && canShareGpx()) {
      const how = await shareRouteFile(f);
      setDone(how === "shared" ? "Sent!" : null);
      if (how === "saved") setNext(afterSaving(app ?? "other", device));
      return;
    }
    saveFile(f);
    const then = afterSaving(app ?? "other", device);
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
      <button type="button" onClick={() => void get(plan?.file ?? "gpx")} disabled={!streets} className="pace-btn-primary w-full px-5 disabled:opacity-60 sm:w-auto">
        {streets ? "Get the file" : "Getting the street names…"}
      </button>
      <p className="mt-2 text-xs text-pace-muted">One GPX file. Works with Garmin, Strava, COROS, Suunto and most running apps.</p>
      <label className="mt-2 flex flex-wrap items-center gap-x-2">
        <span className="font-semibold">How do I load it?</span>
        <select
          value={app ?? ""}
          onChange={(e) => choose(SEND_APPS.find((a) => a === e.target.value) ?? null)}
          className="min-h-11 cursor-pointer border-0 border-b-2 border-pace-line bg-transparent py-2 pr-1 text-base hover:border-pace-ink"
        >
          <option value="">Pick your app</option>
          {SEND_APPS.map((a) => (
            <option key={a} value={a}>
              {APP_NAME[a]}
            </option>
          ))}
        </select>
      </label>
      {plan ? (
        <>
          {plan.steps.length > 1 && plan.file ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
              {plan.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 leading-relaxed">{plan.steps.join(" ")}</p>
          )}
          {!plan.file && link ? (
            <button type="button" onClick={() => void passLink()} className="pace-btn-ghost pace-btn-ghost--sm mt-3">
              Send the link to my {plan.go}
            </button>
          ) : null}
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
