"use client";

/**
 * Small fixes to a finished route, over the whole screen (Ralph, Dec 26): move
 * the start, take out a stray line, pull a part over to another street. The
 * edits themselves are in lib/routeEdit.ts.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchMapboxWalkingDirectionsJson } from "../lib/mapboxClient";
import { facing, gapToJoin, isLoop, moveStart, pull, pullStretch, pullVia, readStreets, removeStretch, sameDrawing, startNear, strayAt, tidy, withoutTip, type WalkingAnswer } from "../lib/routeEdit";
import { formatDistance, useRunnerProfile } from "../lib/runnerProfile";
import { lineLengthMeters, type LatLng } from "../lib/tapRoute";
import MapChunkFallback from "./MapChunkFallback";
import type { Cut, Grab } from "./RouteEditorMap";

const RouteEditorMap = dynamic(() => import("./RouteEditorMap"), { ssr: false, loading: () => <MapChunkFallback className="h-full min-h-0" /> });

type Tool = "start" | "remove" | "move";
const TOOLS: { id: Tool; label: string; how: string }[] = [
  { id: "start", label: "Move the start", how: "Tap where you want to start." },
  { id: "remove", label: "Remove a line", how: "Tap the line you want gone." },
  { id: "move", label: "Move a line", how: "Tap the line, then drag the white dot." },
];

const NO_STREETS = "Couldn't find streets for that. Try again?";
const IN_WATER = "That spot is in the water. Drop it on a street.";
const TOO_FAR = "That needs a huge detour, so we left it alone. Try a spot closer by.";

/** the walking way through these spots, or why it cannot be had */
async function streets(through: LatLng[]): Promise<{ line: LatLng[] } | { no: string }> {
  for (let go = 0; go < 3; go++) {
    if (go) await new Promise((r) => setTimeout(r, 300 * 2 ** go));
    try {
      // the steps say when a part of the way is a ferry
      const found = readStreets((await fetchMapboxWalkingDirectionsJson({ coordinates: through, steps: true })) as WalkingAnswer, through);
      return Array.isArray(found) ? { line: found } : { no: found === "water" ? IN_WATER : found === "far" ? TOO_FAR : NO_STREETS };
    } catch {
      /* again */
    }
  }
  return { no: NO_STREETS };
}

export default function RouteEditor({
  points,
  title,
  earns = false,
  onDone,
  onClose,
  backCloses = false,
}: {
  points: LatLng[];
  title: string;
  /** a brand's logo: a run of it is checked against the original */
  earns?: boolean;
  onDone: (points: LatLng[]) => void;
  onClose: () => void;
  /** Back closes the editor and not the page (a Gallery card sees to that itself) */
  backCloses?: boolean;
}) {
  const [profile] = useRunnerProfile();
  /** every version so far; the last one is on the map */
  const [versions, setVersions] = useState<LatLng[][]>(() => [tidy(points)]);
  const [tool, setTool] = useState<Tool>("start");
  const [cut, setCut] = useState<Cut | null>(null);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [fit, setFit] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const line = versions[versions.length - 1];
  const changed = versions.length > 1;
  const long = (m: number) =>
    m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m (${Math.round((m * 3.28084) / 10) * 10} ft)` : formatDistance(m / 1000, profile.unit);

  const pick = (t: Tool) => {
    setTool(t);
    setCut(null);
    setGrab(null);
    setSay(null);
  };
  const close = useCallback(() => {
    if (changed) setLeaving(true);
    else onClose();
  }, [changed, onClose]);
  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  }, [close]);
  const here = useRef(false);
  useEffect(() => {
    if (!backCloses) return;
    here.current = true;
    const step = () => window.history.pushState({ ...window.history.state, paceEditor: true }, "");
    // a page left and reopened may still have the step
    if (!window.history.state?.paceEditor) step();
    const onPop = () => {
      // back on the page itself: ask about unsaved changes, with a step ready for the next Back
      step();
      latestClose.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      here.current = false;
      // closed for good (React may take it down and put it straight back): take our step away too
      window.setTimeout(() => {
        if (!here.current && window.history.state?.paceEditor) window.history.back();
      });
    };
  }, [backCloses]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = scroll;
      before?.focus?.();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // the gallery's preview below also closes on Escape
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);

  /** puts a new version on the map, unless it is no longer this drawing */
  function add(next: LatLng[], text: string) {
    setCut(null);
    setGrab(null);
    const round = tidy(next.map(([a, b]) => [+a.toFixed(6), +b.toFixed(6)]));
    if (!sameDrawing(points, round)) return setSay("That would wreck the drawing, so we left it alone.");
    setVersions((v) => [...v, round]);
    setSay(text);
  }

  function tap(m: number | null) {
    if (m === null) return setSay("Tap right on the red line.");
    setSay(null);
    if (tool === "start") {
      const r = moveStart(line, m);
      if (r.how === "same") return setSay(isLoop(line) ? "It starts there already." : "This route has two ends, and it already starts at the one nearer your tap.");
      return add(r.line, r.how === "moved" ? "Done. Start and finish at the green dot." : "Done. You start at the other end now.");
    }
    // a loop is worked on from its far side, so the start is never in the way
    const f = facing(line, m);
    if (tool === "remove") setCut({ line: f.line, at: strayAt(f.line, f.m) });
    else setGrab({ line: f.line, m: f.m, stretch: pullStretch(f.line, f.m) });
  }

  async function remove() {
    if (!cut) return;
    const gap = gapToJoin(cut.line, cut.at);
    let join: LatLng[] = [];
    if (gap) {
      setBusy(true);
      const found = await streets(gap);
      setBusy(false);
      if ("no" in found) return setSay(found.no);
      join = found.line;
      if (lineLengthMeters([gap[0], ...join, gap[1]]) > cut.at.to - cut.at.from - 10)
        return setSay("That line has to stay, there's no shorter way. Try Move a line.");
    }
    const next = startNear(removeStretch(cut.line, cut.at, join), line[0]);
    add(next, `Gone. The route is ${long(Math.max(0, lineLengthMeters(line) - lineLengthMeters(next)))} shorter.`);
  }

  async function drop(to: LatLng) {
    if (!grab) return;
    setBusy(true);
    setSay(null);
    const found = await streets(pullVia(grab.line, grab.m, grab.stretch, to));
    setBusy(false);
    if ("no" in found) {
      setGrab(null);
      return setSay(found.no);
    }
    const next = startNear(pull(grab.line, grab.m, grab.stretch, withoutTip(found.line, to)), line[0]);
    const more = lineLengthMeters(next) - lineLengthMeters(line);
    add(next, `Moved.${more >= 500 ? ` That adds ${long(more)}.` : ""} Don't like it? Tap Undo.`);
  }

  const undo = () => {
    setVersions((v) => (v.length > 1 ? v.slice(0, -1) : v));
    setCut(null);
    setGrab(null);
    setSay(null);
  };

  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${title}`}
      tabIndex={-1}
      className="fixed inset-0 z-[1400] flex h-[100dvh] flex-col bg-pace-white font-dm text-pace-ink outline-none"
    >
      <div className="flex items-center justify-between gap-2 border-b border-pace-line px-3 py-2 sm:px-4">
        <div className="min-w-0">
          <h2 className="truncate font-bebas text-lg leading-tight tracking-[0.08em]">Edit {title}</h2>
          <p className="font-bebas text-sm leading-tight tracking-[0.1em] text-pace-muted">{long(lineLengthMeters(line))}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="pace-btn-ghost pace-btn-ghost--sm" onClick={close}>
            Cancel
          </button>
          <button type="button" disabled={!changed || busy} className="pace-btn-primary px-5 py-2 text-xs" onClick={() => onDone(line)}>
            Save
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <RouteEditorMap
          original={versions[0]}
          line={line}
          cut={cut}
          grab={grab}
          busy={busy}
          fit={fit}
          follow={tool === "move"}
          onTap={tap}
          onHover={(m) => {
            const f = facing(line, m);
            setGrab({ line: f.line, m: f.m, stretch: pullStretch(f.line, f.m) });
          }}
          onCut={(at) => setCut((c) => c && { ...c, at })}
          onPull={(to) => void drop(to)}
        />
        <button
          type="button"
          onClick={() => setFit((n) => n + 1)}
          className="absolute left-3 top-3 z-[500] min-h-11 rounded-full border border-pace-line bg-pace-white px-5 text-sm font-semibold shadow"
        >
          Whole route
        </button>
        <button
          type="button"
          disabled={!changed || busy}
          onClick={undo}
          className="absolute right-3 top-3 z-[500] min-h-11 rounded-full border border-pace-line bg-pace-white px-5 text-sm font-semibold shadow disabled:opacity-40"
        >
          Undo
        </button>
      </div>

      <div className="border-t border-pace-line px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-4">
        {leaving ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold">Leave without saving your changes?</p>
            <div className="flex gap-2">
              <button type="button" className="pace-btn-ghost pace-btn-ghost--sm" onClick={onClose}>
                Leave
              </button>
              <button type="button" className="pace-btn-primary px-5 py-2 text-xs" onClick={() => setLeaving(false)}>
                Keep editing
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 sm:flex">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={tool === t.id}
                  disabled={busy}
                  onClick={() => pick(t.id)}
                  className={`min-h-11 rounded border-2 px-2 text-[13px] font-semibold leading-tight sm:px-5 ${
                    tool === t.id ? "border-pace-blue bg-pace-blue text-white" : "border-pace-line bg-pace-white text-pace-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex min-h-[3.25rem] items-center justify-between gap-3">
              <p role="status" className="text-sm leading-snug">
                {busy
                  ? "Finding the streets..."
                  : (say ??
                    (cut ? `The dotted part goes: ${long(cut.at.to - cut.at.from)}. Slide the white dots to change it.` : TOOLS.find((t) => t.id === tool)!.how))}
              </p>
              {cut ? (
                <button type="button" disabled={busy} className="pace-btn-primary shrink-0 px-5 py-2 text-xs" onClick={() => void remove()}>
                  Remove it
                </button>
              ) : tool === "start" ? (
                <button
                  type="button"
                  disabled={busy}
                  className="shrink-0 text-left text-xs font-semibold text-pace-blue underline underline-offset-2"
                  onClick={() => add([...line].reverse(), "Flipped. You run it the other way now.")}
                >
                  Run it the other way round
                </button>
              ) : null}
            </div>
            {earns ? <p className="text-xs text-pace-muted">Want the reward? Keep the logo whole. Moving the start is fine.</p> : null}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
