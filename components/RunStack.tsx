"use client";

import { useEffect, useState, type ComponentProps } from "react";
import type { CuratedRun } from "../lib/curatedManhattanRuns";
import { CITIES, cityAt } from "../lib/cities";
import { KM_PER_MI } from "../lib/distance";
import CuratedRunCard from "./CuratedRunCard";

export type StackItem = Omit<ComponentProps<typeof CuratedRunCard>, "tabs"> & { run: CuratedRun };

/** the routes of one picture on one card, a tab for each length (lib/runGroups.ts) */
export default function RunStack({ items }: { items: StackItem[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const on = items.find((i) => i.run.id === picked) ?? items[0];
  const ids = items.map((i) => i.run.id).join();

  // a link to a route that is behind another tab brings it to the front; its card then opens itself
  useEffect(() => {
    const look = () => {
      const id = window.location.hash.slice(1);
      if (id && ids.split(",").includes(id)) setPicked(id);
    };
    look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, [ids]);

  const city = (run: CuratedRun) => cityAt(run.coords[0]);
  // the tabs name their city only when the picture is in more than one
  const cities = new Set(items.map((i) => city(i.run)));
  const tabs =
    items.length < 2 ? undefined : (
      <div role="group" aria-label={`${on.run.title}: pick a length`} className="flex overflow-x-auto border-t border-pace-line">
        {[...items]
          .sort((a, b) => a.run.distanceKm - b.run.distanceKm)
          .map(({ run }) => (
            <button
              key={run.id}
              type="button"
              aria-pressed={run.id === on.run.id}
              onClick={() => setPicked(run.id)}
              title={run.area.replace(/ · .*$/, "")}
              className={`min-h-11 min-w-16 flex-1 border-b-2 px-1 text-sm transition ${run.id === on.run.id ? "border-pace-yellow font-semibold text-pace-ink" : "border-transparent text-pace-muted hover:text-pace-ink"}`}
            >
              {(run.distanceKm / KM_PER_MI).toFixed(1)} mi
              {cities.size > 1 ? <span className="block pb-1 text-xs font-normal leading-tight">{CITIES[city(run) ?? "nyc"].tab}</span> : null}
            </button>
          ))}
      </div>
    );
  return <CuratedRunCard key={on.run.id} {...on} tabs={tabs} />;
}
