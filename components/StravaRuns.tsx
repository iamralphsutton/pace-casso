"use client";

import { useEffect, useRef, useState } from "react";
import { onTouchScreen } from "../lib/handOver";
import { kmAndMiles } from "../lib/runMessages";
import type { StravaRun } from "../lib/strava";

/** what Strava sent the runner back with, in /rewards?strava=... */
const BACK: Record<string, string> = {
  no: "No problem. You can still upload a file.",
  scope: "We can't see your runs without that box ticked. Try again?",
  busy: "That's a lot of tries. Give it an hour.",
  error: "That didn't work. Try again?",
};
const day = (at: number) => new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/**
 * Pick a run straight from Strava, no file needed. Shows nothing while the
 * connection is off; before it opens to everyone, only at /rewards?strava=try.
 */
export default function StravaRuns({ picked, onPick, gone }: { picked: string | null; onPick: (id: string | null) => void; /** goes up when the connection was used or lost */ gone: number }) {
  const [shown, setShown] = useState(false);
  const [phone, setPhone] = useState(false);
  const [runs, setRuns] = useState<StravaRun[] | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop = false;
    const back = new URLSearchParams(window.location.search).get("strava");
    void (async () => {
      const res = await fetch("/api/strava", { cache: "no-store" }).catch(() => null);
      const got = (await res?.json().catch(() => null)) as { on?: boolean; open?: boolean; runs?: StravaRun[] | null; error?: string } | null;
      if (stop || !got) return;
      // an error only comes from a connection that is on
      if (!(got.error ? back : got.on && (got.open || back))) return;
      setPhone(onTouchScreen());
      setShown(true);
      setRuns(gone ? null : (got.runs ?? null));
      setSay(got.error ?? (back && !gone ? (BACK[back] ?? null) : null));
      if (back === "ok" && got.runs && !gone) requestAnimationFrame(() => box.current?.scrollIntoView({ block: "center" }));
    })();
    return () => {
      stop = true;
    };
  }, [gone]);

  if (!shown) return null;
  return (
    <div ref={box} className="rounded-lg border-2 border-dashed border-pace-line p-5 text-center">
      {say ? (
        <p role="status" className="mb-3 text-sm">
          {say}
        </p>
      ) : null}
      {runs ? (
        <fieldset className="min-w-0 text-left">
          <legend className="text-sm font-semibold">{runs.length ? "Which run?" : "No runs we can see"}</legend>
          <div className="mt-2 max-h-72 divide-y divide-pace-line overflow-y-auto rounded border border-pace-line empty:hidden">
            {runs.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm has-[:checked]:bg-pace-warm">
                <input type="radio" name="strava-run" checked={picked === r.id} onChange={() => onPick(r.id)} className="h-5 w-5 shrink-0" />
                <span className="min-w-0">
                  <strong className="block truncate">{r.name}</strong>
                  <span className="text-xs text-pace-muted">
                    {day(r.at)} · {kmAndMiles(r.meters)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-pace-muted">Not there? On Strava, set who can see it to Followers or Everyone, then reload.</p>
        </fieldset>
      ) : (
        <>
          {/* a plain link: it leaves the site */}
          <a href={`/api/strava/connect${phone ? "?phone=1" : ""}`} className="pace-btn-primary inline-block px-6 py-3 text-sm">
            Use my Strava run
          </a>
          <p className="mt-2 text-xs text-pace-muted">No file needed. We read the run you pick, then let go.</p>
        </>
      )}
    </div>
  );
}
