"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import MarketingNav from "../../components/MarketingNav";
import { fetchMapboxWalkingDirectionsJson } from "../../lib/mapboxClient";
import { findLoop, type Loop } from "../../lib/testLoop";
import type { LatLng } from "../../lib/turnCues";
import { headingWord, makeGuide, startState, step, type Guide, type GuideState } from "../../lib/voiceGuide";

/**
 * Pocket test (Ralph, Dec 29): do spoken turns with street names survive a
 * black screen in a pocket with Spotify playing? Everything that goes wrong is
 * written down and shown at the end. No positions are kept in the notes.
 */
const Step5PreviewMap = dynamic(() => import("../../components/Step5PreviewMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-xl bg-pace-line" />,
});

const KEEP = "pace-voice-test-v1";
const HOLD_MS = 1500;
const GPS_GAP_MS = 8000;
/** a run left open longer ago than this is not picked up again */
const OLD_MS = 3 * 3600_000;

type Note = { t: number; what: string };
type Saved = { loop: Loop; state: GuideState; notes: Note[]; startedAt: number; savedAt: number; away: number; gaps: number; heard: number[] };
type Phase = "ready" | "finding" | "loop" | "running" | "done";
type BatteryLike = { level: number };

const mapDirections = (coordinates: LatLng[]) => fetchMapboxWalkingDirectionsJson({ coordinates, steps: true, overview: "full", language: "en" });

function readSaved(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEEP) ?? "null") as Saved | null;
    return s && Date.now() - s.savedAt < OLD_MS ? s : null;
  } catch {
    return null;
  }
}

async function battery(): Promise<string> {
  try {
    const b = await (navigator as Navigator & { getBattery?: () => Promise<BatteryLike> }).getBattery?.();
    return b ? `${Math.round(b.level * 100)}%` : "not told by this phone";
  } catch {
    return "not told by this phone";
  }
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export default function VoiceTestPage() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [loop, setLoop] = useState<Loop | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState<Saved | null>(null);
  const [next, setNext] = useState("");
  const [report, setReport] = useState<Saved | null>(null);
  const [music, setMusic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const run = useRef<Saved | null>(null);
  const guide = useRef<Guide | null>(null);
  const watch = useRef<number | null>(null);
  const lock = useRef<WakeLockSentinel | null>(null);
  const active = useRef(false);
  const lastFix = useRef<number | null>(null);
  const hiddenAt = useRef<number | null>(null);
  const hold = useRef<number | null>(null);
  /** Chrome can drop a sentence nobody holds on to */
  const speaking = useRef<SpeechSynthesisUtterance | null>(null);
  const black = useRef<HTMLDivElement | null>(null);

  const save = useCallback(() => {
    if (!run.current) return;
    run.current.savedAt = Date.now();
    try {
      localStorage.setItem(KEEP, JSON.stringify(run.current));
    } catch {
      /* private mode: the run still works, it just cannot be picked up again */
    }
  }, []);

  const note = useCallback(
    (what: string) => {
      if (!run.current) return;
      run.current.notes.push({ t: Date.now() - run.current.startedAt, what });
      save();
    },
    [save],
  );

  const speak = useCallback(
    (text: string, cue?: number) => {
      const asked = Date.now();
      note(`Say: ${text}`);
      if (!("speechSynthesis" in window)) return note("This browser has no voice");
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.volume = 1;
      u.onstart = () => {
        const late = Date.now() - asked;
        if (late > 1500) note(`Voice started ${(late / 1000).toFixed(1)} s late`);
      };
      u.onend = () => {
        if (cue !== undefined && run.current && !run.current.heard.includes(cue)) run.current.heard.push(cue);
        save();
      };
      u.onerror = (e) => note(`Voice failed: ${e.error}`);
      speaking.current = u;
      window.speechSynthesis.speak(u);
    },
    [note, save],
  );

  const keepAwake = useCallback(async () => {
    try {
      if (!navigator.wakeLock) return note("This browser cannot keep the screen on");
      const l = await navigator.wakeLock.request("screen");
      if (!active.current) return void l.release();
      lock.current = l;
      note("Screen kept on");
      l.addEventListener("release", () => active.current && note("Keep-screen-on was switched off"));
    } catch (e) {
      note(`Could not keep the screen on: ${e instanceof Error ? e.message : "unknown"}`);
    }
  }, [note]);

  const finish = useCallback(
    async (why: string) => {
      if (!active.current || !run.current) return;
      active.current = false;
      note(why);
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
      watch.current = null;
      void lock.current?.release().catch(() => {});
      lock.current = null;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      note(`Battery at the end: ${await battery()}`);
      setReport({ ...run.current });
      setPhase("done");
      try {
        localStorage.removeItem(KEEP);
      } catch {
        /* nothing was kept */
      }
    },
    [note],
  );

  const startWatch = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const r = run.current;
        const g = guide.current;
        if (!active.current || !r || !g) return;
        const at = Date.now();
        if (lastFix.current !== null && at - lastFix.current > GPS_GAP_MS) {
          r.gaps++;
          note(`No GPS for ${Math.round((at - lastFix.current) / 1000)} s`);
        }
        if (lastFix.current === null) note(`GPS on, good to ${Math.round(p.coords.accuracy)} m`);
        lastFix.current = at;
        const { state, say } = step(g, r.state, { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at });
        r.state = state;
        for (const s of say) speak(s.text, s.kind === "now" ? s.cue : undefined);
        const t = g.turns.find((x) => x.atM > state.atM);
        setNext(state.off ? "Off the route" : t ? `${t.text}${t.street ? ` onto ${t.street}` : ""}` : "To the finish");
        save();
        if (state.done) void finish("Finished the loop");
      },
      (e) => note(`GPS error: ${e.message}`),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }, [finish, note, save, speak]);

  // leaving the page is what stops the directions: write down when, and pick up again
  useEffect(() => {
    const onVisible = () => {
      if (!active.current || !run.current) return;
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        note("Left the page or the phone locked");
      } else if (hiddenAt.current !== null) {
        const s = Math.max(1, Math.round((Date.now() - hiddenAt.current) / 1000));
        hiddenAt.current = null;
        run.current.away++;
        note(`Back after ${s} s`);
        speak(`Directions stopped for ${s} seconds. They are back on.`);
        startWatch();
        void keepAwake();
      }
    };
    // the back swipe lands here first instead of leaving
    const onBack = () => {
      if (!active.current) return;
      history.pushState({ pocket: true }, "");
      note("Back swipe, ignored");
    };
    const onFull = () => active.current && !document.fullscreenElement && note("Full screen was closed");
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("fullscreenchange", onFull);
    window.addEventListener("popstate", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("fullscreenchange", onFull);
      window.removeEventListener("popstate", onBack);
    };
  }, [keepAwake, note, speak, startWatch]);

  useEffect(() => {
    // read after the first paint: the server does not know what this phone kept
    const t = window.setTimeout(() => setUnfinished(readSaved()), 0);
    return () => {
      window.clearTimeout(t);
      active.current = false;
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
      void lock.current?.release().catch(() => {});
    };
  }, []);

  async function find() {
    setError(null);
    setPhase("finding");
    try {
      if (!navigator.geolocation) throw new Error("This browser has no GPS.");
      const p = await new Promise<GeolocationPosition>((yes, no) =>
        navigator.geolocation.getCurrentPosition(yes, no, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }),
      ).catch((e: GeolocationPositionError) => {
        throw new Error(e.code === 1 ? "Location is blocked for this site. Allow it, then try again." : "No GPS yet. Step outside and try again.");
      });
      const found = await findLoop([p.coords.latitude, p.coords.longitude], mapDirections);
      if (!found) throw new Error("No good loop from here. Walk to a street with blocks around it and try again.");
      setLoop(found);
      setPhase("loop");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work. Try again.");
      setPhase("ready");
    }
  }

  /** straight from the tap: phones only allow the voice and full screen from one */
  function start(from: Saved | null) {
    const l = from?.loop ?? loop;
    if (!l) return;
    const now = Date.now();
    run.current = from ?? { loop: l, state: startState(), notes: [], startedAt: now, savedAt: now, away: 0, gaps: 0, heard: [] };
    guide.current = makeGuide(l.line, l.streets);
    lastFix.current = null;
    hiddenAt.current = null;
    active.current = true;
    setLoop(l);
    setUnfinished(null);
    setNext("");
    setPhase("running");
    if (from) run.current.away++;
    speak(from ? "Directions are back on." : `Directions are on. Start heading ${headingWord(l.line)}.`);
    void document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => note("Full screen is not allowed here"));
    history.pushState({ pocket: true }, "");
    void keepAwake();
    startWatch();
    if (!from) void battery().then((b) => note(`Battery at the start: ${b}`));
  }

  // React listens to touches passively, so swallowing them needs a listener of our own
  useEffect(() => {
    const el = black.current;
    if (phase !== "running" || !el) return;
    let touches = 0;
    const swallow = (e: Event) => {
      e.preventDefault();
      if (e.type === "touchstart" && ++touches % 10 === 1) note(`Touches on the black screen so far: ${touches}`);
    };
    const kinds = ["touchstart", "touchmove", "contextmenu"] as const;
    kinds.forEach((k) => el.addEventListener(k, swallow, { passive: false }));
    document.body.style.overflow = "hidden";
    return () => {
      kinds.forEach((k) => el.removeEventListener(k, swallow));
      document.body.style.overflow = "";
    };
  }, [phase, note]);

  const holdOn = () => {
    if (hold.current !== null) window.clearTimeout(hold.current);
    hold.current = window.setTimeout(() => void finish("Stopped by hand"), HOLD_MS);
  };
  const holdOff = () => {
    if (hold.current !== null) window.clearTimeout(hold.current);
    hold.current = null;
  };

  if (phase === "running")
    return (
      <div ref={black} data-testid="black" className="fixed inset-0 z-[9999] flex touch-none select-none flex-col items-center justify-between bg-black py-16 font-dm text-neutral-600">
        <p className="px-6 text-center text-sm">{next || "Waiting for GPS"}</p>
        <button
          type="button"
          onPointerDown={holdOn}
          onPointerUp={holdOff}
          onPointerLeave={holdOff}
          onPointerCancel={holdOff}
          className="touch-none px-8 py-5 text-sm"
        >
          Hold to stop
        </button>
      </div>
    );

  const turns = report ? makeGuide(report.loop.line, report.loop.streets).turns.length : 0;
  const text = report
    ? [
        `PaceCasso voice test, ${new Date(report.startedAt).toLocaleString()}`,
        `Turns spoken: ${report.heard.length} of ${turns}`,
        `Directions stopped: ${report.away} times. GPS gaps: ${report.gaps}`,
        `Spotify when the voice spoke: ${music ?? "not answered"}`,
        navigator.userAgent,
        ...report.notes.map((n) => `${clock(n.t)} ${n.what}`),
      ].join("\n")
    : "";

  async function send() {
    try {
      if (navigator.share) return await navigator.share({ title: "PaceCasso voice test", text });
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* closed the share menu */
    }
  }

  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-8 font-dm text-pace-ink">
        <div className="mx-auto max-w-xl">
          <h1 className="font-pace-heading text-2xl uppercase tracking-wide text-pace-blue sm:text-3xl">Voice test</h1>

          {phase === "ready" || phase === "finding" ? (
            <>
              <p className="mt-2 text-sm leading-relaxed">Go outside, stand on a street, and get a short loop from right there.</p>
              {unfinished ? (
                <button type="button" onClick={() => start(unfinished)} className="pace-btn-primary mt-5 w-full px-6 py-4 text-base">
                  Keep going
                </button>
              ) : null}
              <button
                type="button"
                disabled={phase === "finding"}
                onClick={() => void find()}
                className={`${unfinished ? "mt-4 w-full text-sm underline" : "pace-btn-primary mt-5 w-full px-6 py-4 text-base"} disabled:opacity-60`}
              >
                {phase === "finding" ? "Finding a loop..." : unfinished ? "Start over with a new loop" : "Find my loop"}
              </button>
              {error ? (
                <p role="alert" className="mt-4 rounded-xl border border-pace-line bg-pace-white p-4 text-sm">
                  {error}
                </p>
              ) : null}
            </>
          ) : null}

          {phase === "loop" && loop ? (
            <>
              <p className="mt-2 text-sm leading-relaxed">
                <strong>{(loop.meters / 1609.344).toFixed(1)} miles.</strong> Start heading {headingWord(loop.line)}.
              </p>
              <div className="mt-4 h-[320px]">
                <Step5PreviewMap routeLine={loop.line} originalArt={[]} showOriginalArt={false} showEndpoints pageScroll slim />
              </div>
              <ol className="ml-4 mt-4 list-decimal space-y-1 text-sm leading-relaxed">
                {makeGuide(loop.line, loop.streets).turns.map((t, i) => (
                  <li key={i}>
                    {t.text}
                    {t.street ? ` onto ${t.street}` : ""}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-relaxed">
                Start Spotify first. Then tap Start and put the phone in your pocket. <strong>Do not press the side button.</strong> Watch for cars.
              </p>
              <button type="button" onClick={() => start(null)} className="pace-btn-primary mt-4 w-full px-6 py-4 text-base">
                Start
              </button>
            </>
          ) : null}

          {phase === "done" && report ? (
            <>
              <p className="mt-3 text-lg">
                <strong>
                  {report.heard.length} of {turns} turns spoken.
                </strong>
              </p>
              <p className="mt-1 text-sm">
                Directions stopped {report.away === 1 ? "once" : `${report.away} times`}. GPS gaps: {report.gaps}.
              </p>
              <p className="mt-5 text-sm font-bold">What did Spotify do when the voice spoke?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Got quieter", "Stayed loud", "Paused", "No music"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={music === m}
                    onClick={() => setMusic(m)}
                    className={`rounded-full border px-4 py-2 text-sm ${music === m ? "border-pace-blue bg-pace-blue text-white" : "border-pace-line bg-pace-white"}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => void send()} className="pace-btn-primary mt-5 w-full px-6 py-4 text-base">
                {copied ? "Copied" : "Send the notes"}
              </button>
              <pre className="mt-5 whitespace-pre-wrap rounded-xl border border-pace-line bg-pace-white p-3 text-xs leading-relaxed">{text}</pre>
            </>
          ) : null}
        </div>
      </main>
    </>
  );
}
