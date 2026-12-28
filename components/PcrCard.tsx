import Image from "next/image";
import type { ReactNode } from "react";
import type { PublicRun } from "../lib/profiles";
import { kmAndMiles } from "../lib/runMessages";
import RouteMap from "./RouteMap";

/** the person's picture, or the first letter of their name */
export function Avatar({ photo, name, className }: { photo: string | null | undefined; name: string; className: string }) {
  return photo ? (
    // a small data URL: the image optimizer has nothing to add
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" className={`shrink-0 rounded-full border-2 border-pace-yellow object-cover ${className}`} />
  ) : (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-pace-yellow bg-pace-warm font-pace-heading uppercase text-pace-blue ${className}`}
    >
      {[...name][0]}
    </span>
  );
}

/** the routes are all in New York, so the day is New York's */
export const day = (at: number) => new Date(at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "America/New_York" });

/** the route on its map: a picture we made, or one put together here for a runner's drawing */
export function RoutePicture({ run }: { run: Pick<PublicRun, "line" | "routeId"> }) {
  return run.line ? (
    <RouteMap line={run.line} />
  ) : (
    <Image src={`/curated/${run.routeId}.png`} alt="" fill sizes="(min-width: 640px) 240px, 50vw" className="object-cover" />
  );
}

/** one PCR (PaceCasso route someone ran); used on the profile and on public pages. `href`: where others can run it too */
export default function PcrCard({ run, href, extra, dim, children }: { run: Omit<PublicRun, "id">; href?: string | null; extra?: string; dim?: boolean; children?: ReactNode }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-pace-line bg-pace-white">
      <div className={`relative aspect-square w-full ${dim ? "opacity-40" : ""}`}>
        {href ? (
          <a href={href} aria-label={`Run ${run.title}`} className="absolute inset-0">
            <RoutePicture run={run} />
          </a>
        ) : (
          <RoutePicture run={run} />
        )}
      </div>
      <div className="flex flex-1 flex-col border-t border-pace-line p-3 text-sm">
        <strong className="break-words">{run.title}</strong>
        <span className="text-xs text-pace-muted">{kmAndMiles(run.runM)}</span>
        <span className="text-xs text-pace-muted">
          {day(run.at)}
          {extra ? ` · ${extra}` : ""}
        </span>
        {run.sponsor ? <span className="mt-1 text-xs font-semibold text-pace-blue">{run.sponsor} reward earned</span> : null}
        {href ? (
          <a href={href} className="mt-auto inline-flex min-h-11 items-center font-semibold text-pace-blue">
            Run this one →
          </a>
        ) : null}
        {children}
      </div>
    </li>
  );
}
