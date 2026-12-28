"use client";

import { useRef, useState } from "react";
import type { CuratedRun } from "../lib/curatedManhattanRuns";
import { KM_PER_MI } from "../lib/distance";
import { AREAS, browse, GALLERY, LENGTHS, SORTS, TOO_FAR_KM, type Length, type Sort } from "../lib/galleryBrowse";
import type { LatLng } from "../lib/turnCues";
import CuratedRunCard from "./CuratedRunCard";
import { LikeButton } from "./SocialButtons";

export type GalleryRun = CuratedRun & { likes: number; liked: boolean; own: boolean };

const chip = (on: boolean) =>
  `min-h-11 rounded border px-3 py-2 font-bebas text-sm tracking-[0.08em] transition ${on ? "border-pace-blue bg-pace-blue text-white" : "border-pace-line bg-pace-white text-pace-ink hover:border-pace-blue"}`;

export default function GalleryBrowser({ runs, signedIn }: { runs: GalleryRun[]; signedIn: boolean }) {
  const [sort, setSort] = useState<Sort>("liked");
  const [length, setLength] = useState<Length>("any");
  const [from, setFrom] = useState<{ at: LatLng; name: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** an answer that arrives after they picked something else is dropped */
  const turn = useRef(0);

  const pickSort = (s: Sort) => {
    const mine = ++turn.current;
    setSort(s);
    setNote(null);
    setAsking(false);
    if (s !== "near" || from) return;
    const no = "Couldn't get your location. Pick an area instead.";
    if (!navigator.geolocation) return setNote(no);
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (mine !== turn.current) return;
        setAsking(false);
        const at: LatLng = [p.coords.latitude, p.coords.longitude];
        const closest = browse(runs, { sort: "near", length: "any", from: at })[0]?.away ?? 0;
        if (closest > TOO_FAR_KM) return setNote("Our routes are all in New York City, and you're not. Pick an area instead.");
        setFrom({ at, name: "you" });
      },
      () => {
        if (mine !== turn.current) return;
        setAsking(false);
        setNote(no);
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };
  const pickArea = (name: string) => {
    turn.current++;
    setAsking(false);
    setNote(null);
    const area = AREAS.find((a) => a.name === name);
    setFrom(area ?? null);
  };

  const found = browse(runs, { sort, length, from: sort === "near" ? (from?.at ?? null) : null });
  return (
    <>
      <div className="mt-6 space-y-3 rounded-xl border border-pace-line bg-pace-white p-4">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Sort by">
          {(Object.keys(SORTS) as Sort[]).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => pickSort(s)} className={chip(sort === s)}>
              {SORTS[s]}
            </button>
          ))}
        </div>
        {sort === "near" ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <span>Closest to</span>
              <select
                value={from && from.name !== "you" ? from.name : ""}
                onChange={(e) => (e.target.value ? pickArea(e.target.value) : (setFrom(null), setNote("Pick an area, or tap Closest to me again.")))}
                className="min-h-11 rounded border border-pace-line bg-pace-white px-2 text-base"
              >
                <option value="">{from?.name === "you" ? "Where I am" : "Pick an area"}</option>
                {AREAS.map((a) => (
                  <option key={a.name}>{a.name}</option>
                ))}
              </select>
            </label>
            <p role="status" className="text-pace-muted">
              {asking ? "Finding you…" : (note ?? "Your location stays on your phone or computer.")}
            </p>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Length">
          {(Object.keys(LENGTHS) as Length[]).map((l) => (
            <button key={l} type="button" aria-pressed={length === l} onClick={() => setLength(l)} className={chip(length === l)}>
              {LENGTHS[l].label}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="mt-4 text-sm text-pace-muted">
        {found.length} {found.length === 1 ? "route" : "routes"}
      </p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {found.map((run) => (
          <CuratedRunCard
            key={run.id}
            run={run}
            away={run.away === undefined ? undefined : `${(run.away / KM_PER_MI).toFixed(1)} mi from ${from?.name}`}
            like={<LikeButton owner={GALLERY} item={run.id} what={run.title} count={run.likes} on={run.liked} signedIn={signedIn} own={run.own} />}
          />
        ))}
      </div>
    </>
  );
}
