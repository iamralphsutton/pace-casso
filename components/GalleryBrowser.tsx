"use client";

import { useRef, useState } from "react";
import type { CuratedRun } from "../lib/curatedManhattanRuns";
import { CITIES, cityAt, CITY_IDS, type CityId } from "../lib/cities";
import { KM_PER_MI } from "../lib/distance";
import { AREAS, browse, GALLERY, LENGTHS, SORTS, TOO_FAR_KM, type Length, type Sort } from "../lib/galleryBrowse";
import { groupRuns } from "../lib/runGroups";
import type { LatLng } from "../lib/turnCues";
import RunStack from "./RunStack";
import { LikeButton } from "./SocialButtons";

export type GalleryRun = CuratedRun & { likes: number; liked: boolean; own: boolean };

const menu = "min-h-11 cursor-pointer border-0 border-b-2 border-pace-line bg-transparent py-2 pr-1 text-base font-medium text-pace-ink hover:border-pace-ink";

const HOME = "your zip code";

export default function GalleryBrowser({ runs, signedIn, home }: { runs: GalleryRun[]; signedIn: boolean; /** where the zip code on their profile is */ home: LatLng | null }) {
  const [sort, setSort] = useState<Sort>("liked");
  const [length, setLength] = useState<Length>("any");
  const [city, setCity] = useState<CityId | null>(null);
  const [from, setFrom] = useState<{ at: LatLng; name: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** an answer that arrives after they picked something else is dropped */
  const turn = useRef(0);

  const pickSort = (s: Sort) => {
    turn.current++;
    setSort(s);
    setNote(null);
    setAsking(false);
    if (s !== "near" || from) return;
    // the zip code on their profile, and no question from the browser
    if (home) setFrom({ at: home, name: HOME });
    else findMe();
  };
  const findMe = () => {
    const mine = ++turn.current;
    setFrom(null);
    setNote(null);
    const no = "Couldn't get your location. Pick an area instead.";
    if (!navigator.geolocation) return setNote(no);
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (mine !== turn.current) return;
        setAsking(false);
        const at: LatLng = [p.coords.latitude, p.coords.longitude];
        const closest = browse(runs, { sort: "near", length: "any", from: at })[0]?.away ?? 0;
        if (closest > TOO_FAR_KM) return setNote("No routes near you yet. Pick an area instead.");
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
    setFrom(name === HOME && home ? { at: home, name } : (AREAS.find((a) => a.name === name) ?? null));
  };

  const found = browse(runs, { sort, length, city: sort === "near" ? null : city, from: sort === "near" ? (from?.at ?? null) : null });
  const cards = groupRuns(found);
  const cities = CITY_IDS.filter((c) => runs.some((r) => cityAt(r.coords[0]) === c));
  return (
    <>
      {/* two plain menus: eight buttons here were too much (Ralph, Dec 29) */}
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1">
        <select aria-label="Sort by" value={sort} onChange={(e) => pickSort(e.target.value as Sort)} className={menu}>
          {(Object.keys(SORTS) as Sort[]).map((s) => (
            <option key={s} value={s}>
              {SORTS[s]}
            </option>
          ))}
        </select>
        <select aria-label="Length" value={length} onChange={(e) => setLength(e.target.value as Length)} className={menu}>
          {(Object.keys(LENGTHS) as Length[]).map((l) => (
            <option key={l} value={l}>
              {LENGTHS[l].label}
            </option>
          ))}
        </select>
        {/* the closest ones pick the city by themselves */}
        {sort !== "near" && cities.length > 1 ? (
          <select aria-label="City" value={city ?? ""} onChange={(e) => setCity((e.target.value || null) as CityId | null)} className={menu}>
            <option value="">Any city</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {CITIES[c].short}
              </option>
            ))}
          </select>
        ) : null}
        {sort === "near" ? (
          <select
            aria-label="Closest to"
            value={from?.name ?? (asking ? "you" : "")}
            onChange={(e) => (e.target.value === "you" ? findMe() : pickArea(e.target.value))}
            className={menu}
          >
            {from || asking ? null : <option value="">Pick an area</option>}
            {home ? <option value={HOME}>My zip code</option> : null}
            <option value="you">Where I am</option>
            {AREAS.map((a) => (
              <option key={a.name}>{a.name}</option>
            ))}
          </select>
        ) : null}
      </div>
      <p role="status" className={asking || note ? "mt-1 text-sm text-pace-muted" : "sr-only"}>
        {asking ? "Finding you…" : (note ?? `${cards.length} ${cards.length === 1 ? "picture" : "pictures"}`)}
      </p>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((stack) => (
          <RunStack
            // sorted or filtered again, a card opens on the route that put it there
            key={stack.map((r) => r.id).join()}
            items={stack.map((run) => ({
              run,
              away: run.away === undefined ? undefined : `${(run.away / KM_PER_MI).toFixed(1)} mi from ${from?.name}`,
              like: <LikeButton owner={GALLERY} item={run.id} what={run.title} count={run.likes} on={run.liked} signedIn={signedIn} own={run.own} />,
            }))}
          />
        ))}
      </div>
    </>
  );
}
