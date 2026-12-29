"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { CuratedRun } from "../lib/curatedManhattanRuns";
import type { CardReward } from "../lib/rewardCampaigns";
import { formatDistance, KM_PER_MI } from "../lib/distance";
import { isLoop } from "../lib/galleryBrowse";
import { estimateSeconds, formatDuration, useRunnerProfile } from "../lib/runnerProfile";
import { useEditedRoutes } from "../lib/editedRoutes";
import { routeFile } from "../lib/routeFile";
import RouteMap from "./RouteMap";
import SendRoute from "./SendRoute";
import ShareRun from "./ShareRun";

const Step5PreviewMap = dynamic(() => import("./Step5PreviewMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[280px] w-full items-center justify-center rounded-xl border border-pace-line bg-pace-warm text-xs text-pace-muted">
      Loading map…
    </div>
  ),
});

const RouteEditor = dynamic(() => import("./RouteEditor"), { ssr: false });

const REWARD_LABEL: Record<CardReward["status"], string> = {
  live: "Run it, earn it",
  practice: "Run it, earn it (test, practice code)",
  example: "Made-up reward, not a real offer",
};

/**
 * Gallery card for a curated run. Clicking opens an interactive map preview
 * of the actual route — sending it to a watch or app lives inside the preview, so nobody
 * gets a surprise download from a single click.
 */
export default function CuratedRunCard({ run, reward, like, away, tabs }: { run: CuratedRun; /** the other lengths of the same picture (RunStack) */ tabs?: ReactNode; reward?: CardReward; /** "0.4 mi from you" */ away?: string; /** its like button */ like?: ReactNode }) {
  const [open, setOpen] = useState(false);
  /** the same, known at once: Back can come before the screen has caught up */
  const isOpen = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  /** this person's own version of the route, when they changed it */
  const [edited, keepEdit] = useEditedRoutes();
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const mine = edited(run.id);
  const file: ComponentProps<typeof SendRoute>["file"] = (kind, streets) => routeFile(mine?.points ?? run.coords, run.title, mine?.km ?? run.distanceKm, kind, undefined, undefined, streets);
  // the older routes carry their distance inside `area`: "Midtown · 16.4 km, one continuous line"
  const place = run.area.replace(/ · [\d.]+ km, one continuous line$/, "");
  const [{ paceSecPerKm }] = useRunnerProfile();
  /** miles first, like the length buttons above the Gallery */
  const takes = (km: number) => `${formatDistance(km, "mi")} · about ${formatDuration(estimateSeconds(km, paceSecPerKm))}`;
  const line = mine?.points ?? run.coords;

  // an open preview is a step in the history, so Back on a phone closes it instead of leaving the page (Dec 28 review)
  const show = useCallback(() => {
    if (window.history.state?.paceRoute !== run.id) window.history.pushState({ ...window.history.state, paceRoute: run.id }, "");
    isOpen.current = true;
    setOpen(true);
  }, [run.id]);
  const close = useCallback(() => {
    setOpen(false);
    if (window.history.state?.paceRoute === run.id) window.history.back();
  }, [run.id]);
  useEffect(() => {
    const onPop = () => {
      const here = window.history.state?.paceRoute === run.id;
      const was = isOpen.current;
      isOpen.current = here;
      setOpen(here);
      // tapping a link to a # is a "pop" too: only a preview that was open has anything to tidy up
      if (here || !was) return;
      setEditing(false);
      // so the same link opens it again
      if (window.location.hash === `#${run.id}`) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [run.id]);

  // the landing page's gallery tiles link to /gallery#<id> (Ralph, Oct 30:
  // "the route gallery does nothing on the main site"), so open that preview
  useEffect(() => {
    const look = () => {
      if (window.location.hash === `#${run.id}`) show();
    };
    look();
    // a link further down the same page (Rewards) only changes the hash
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, [run.id, show]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    // the keyboard goes into the preview, and back to the card afterwards
    const before = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [open, close]);

  return (
    <div className={`relative flex flex-col ${tabs ? "bg-pace-white shadow-sm" : ""}`}>
      {/* beside the card, not in it: a button cannot hold another one */}
      {like ? <div className="absolute right-2 top-2 z-10 rounded-full border border-pace-line bg-pace-white shadow-sm">{like}</div> : null}
      <button
        type="button"
        onClick={show}
        className="pace-card-editorial group flex flex-1 flex-col overflow-hidden text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pace-yellow focus-visible:ring-offset-2"
        title={`Preview ${run.title} on the map`}
      >
        <div className="relative aspect-square w-full overflow-hidden bg-white">
          {run.by ? (
            <RouteMap line={run.coords} label={`${run.title} on the street map`} />
          ) : (
            <Image
              src={`/curated/${run.id}.png`}
              alt={`${run.title} — the actual route drawn on the street map`}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className="object-cover transition group-hover:scale-[1.03]"
            />
          )}
        </div>
        <div className="w-full border-t border-pace-line p-2.5 sm:p-3">
          <h3 className="font-bebas text-lg leading-tight tracking-[0.06em] text-pace-ink">
            {run.title}
          </h3>
          {/* short here; kilometers, the joke and the hills are in the preview */}
          <p className="mt-0.5 text-sm font-semibold text-pace-ink">
            {(run.distanceKm / KM_PER_MI).toFixed(1)} mi <span className="font-normal text-pace-muted">· {formatDuration(estimateSeconds(run.distanceKm, paceSecPerKm))}</span>
          </p>
          <p className="mt-0.5 text-xs leading-snug text-pace-muted">{place}</p>
          {away ? <p className="mt-1 text-xs font-semibold">{away}</p> : null}
          {reward ? (
            <p className="mt-2 rounded border-l-2 border-pace-yellow bg-pace-warm px-2 py-1.5 text-sm leading-snug">
              <span className="block text-[11px] font-semibold text-pace-muted">{REWARD_LABEL[reward.status]}</span>
              <strong>{reward.text}</strong>
            </p>
          ) : null}
        </div>
      </button>
      {tabs}

      {open ? (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-pace-ink/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${run.title} route preview`}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-pace-line bg-pace-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-pace-line px-4 py-3">
              <div className="min-w-0">
                <h3 className="font-bebas text-xl tracking-[0.08em] text-pace-ink">
                  {run.title}
                </h3>
                <p className="mt-0.5 text-sm font-semibold text-pace-ink">{takes(mine?.km ?? run.distanceKm)}</p>
                <p className="mt-0.5 text-xs text-pace-muted">{mine ? "With your changes" : place}</p>
                <p className="mt-0.5 text-xs text-pace-muted">{run.blurb}</p>
              </div>
              <button
                ref={closeButton}
                type="button"
                onClick={close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-pace-muted transition hover:bg-pace-ink/10 hover:text-pace-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pace-yellow"
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <div className={`p-3 ${sending ? "hidden h-[38dvh] min-h-[304px] shrink-0 [@media(min-width:640px)_and_(min-height:780px)]:block" : "h-[min(42dvh,460px)] min-h-[304px] shrink-0 sm:h-[min(55dvh,460px)]"}`}>
              <Step5PreviewMap
                key={sending ? "small" : "full"} // a map that was hidden comes back blank, so draw it again
                routeLine={line}
                originalArt={[]}
                showOriginalArt={false}
                slim={run.fromDraw}
                showEndpoints
              />
            </div>
            {sending ? null : (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-3 text-xs text-pace-muted">
                {isLoop(line) ? (
                  <span>
                    <span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-green-600" />
                    Start and finish. It&apos;s a loop.
                  </span>
                ) : (
                  <>
                    <span>
                      <span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-green-600" />
                      Start
                    </span>
                    <span>
                      <span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-gray-900" />
                      Finish
                    </span>
                  </>
                )}
                <a href={`https://www.google.com/maps/search/?api=1&query=${line[0][0]},${line[0][1]}`} target="_blank" rel="noopener noreferrer" className="pace-tap font-semibold text-pace-blue">
                  See where it starts →
                </a>
              </p>
            )}
            {/* the steps take the map's place on a small or short screen, so they are never below the fold */}
            {sending ? (
              <div className="min-h-0 overflow-y-auto">
                <SendRoute line={line} file={file} link={`${run.brand ? "/rewards" : "/gallery"}#${run.id}`} changed={Boolean(mine)} />
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3 overflow-y-auto border-t border-pace-line px-4 py-3">
              <p className="text-xs text-pace-muted">
                {run.by?.slug ? (
                  <>
                    Made by{" "}
                    <Link href={`/pcr/${run.by.slug}`} className="text-pace-blue underline underline-offset-2">
                      {run.by.name}
                    </Link>
                    .{" "}
                  </>
                ) : null}
                {!reward ? (
                  "Ran it? Add it to your profile."
                ) : reward.status === "example" ? (
                  <>Made-up reward: {reward.text}. The brand isn&apos;t in on it, so you can&apos;t claim it.</>
                ) : (
                  <>Your reward: {reward.text}.</>
                )}{" "}
                <a
                  // a plain link: on Rewards itself it only changes the #, and the page then shows the form. No step back, that would undo the link
                  href={reward && reward.status !== "example" ? "/rewards#submit" : "/profile"}
                  onClick={() => {
                    isOpen.current = false;
                    setOpen(false);
                  }}
                  className="text-pace-blue underline underline-offset-2"
                >
                  {reward && reward.status !== "example" ? "Ran it? Upload your run" : "Add a run"}
                </a>
                {mine ? (
                  <>
                    {" "}
                    <button type="button" onClick={() => keepEdit(run.id, null)} className="text-pace-blue underline underline-offset-2">
                      Take my changes off
                    </button>
                  </>
                ) : null}
              </p>
              {/* two by two on a phone, one row beside the text on anything wider */}
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                <button type="button" onClick={() => setEditing(true)} className="pace-btn-ghost pace-btn-ghost--sm">
                  Edit route
                </button>
                <ShareRun id={mine ? undefined : run.id} title={run.title} km={mine?.km ?? run.distanceKm} points={line} />
                <button type="button" aria-expanded={sending} onClick={() => setSending((v) => !v)} className={`${sending ? "pace-btn-ghost pace-btn-ghost--sm" : "pace-btn-primary px-4 py-2 text-xs"} max-sm:order-first max-sm:col-span-2`}>
                  {sending ? "Back to the map" : "Send to my watch or app"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {editing ? (
        <RouteEditor
          points={mine?.points ?? run.coords}
          title={run.title}
          earns={Boolean(reward && reward.status !== "example")}
          onDone={(points) => {
            keepEdit(run.id, points);
            setEditing(false);
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </div>
  );
}
