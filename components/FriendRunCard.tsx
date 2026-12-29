"use client";

import { formatDistance } from "../lib/distance";
import { routeFile } from "../lib/routeFile";
import { estimateSeconds, formatDuration, useRunnerProfile } from "../lib/runnerProfile";
import type { FriendRun } from "../lib/sharedRoutes";
import RouteMap from "./RouteMap";
import SendRoute from "./SendRoute";

/** the route a friend sent: what it is, where it starts, and the file */
export default function FriendRunCard({ run }: { run: FriendRun }) {
  const [{ paceSecPerKm }] = useRunnerProfile();
  const name = run.title ?? "PaceCasso run";
  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-pace-line bg-pace-white">
      <div className="aspect-square w-full">
        <RouteMap line={run.points} label={`${name} on the street map`} />
      </div>
      <div className="border-t border-pace-line px-4 py-3">
        {run.title ? <h2 className="font-bebas text-2xl leading-tight tracking-[0.06em]">{run.title}</h2> : null}
        <p className="text-base font-semibold">
          {formatDistance(run.km, "mi")} · about {formatDuration(estimateSeconds(run.km, paceSecPerKm))}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-pace-muted">
          {run.city ? <span>{run.city}</span> : null}
          <a href={`https://www.google.com/maps/search/?api=1&query=${run.points[0][0]},${run.points[0][1]}`} target="_blank" rel="noopener noreferrer" className="pace-tap font-semibold text-pace-blue">
            See where it starts →
          </a>
        </p>
      </div>
      <SendRoute line={run.points} file={(kind, streets) => routeFile(run.points, name, run.km, kind, paceSecPerKm, name, streets)} link={`/run/${run.id}`} />
    </div>
  );
}
