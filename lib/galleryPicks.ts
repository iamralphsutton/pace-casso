import { CLASSIC_RUNS } from "./allRuns";
import type { CityId } from "./cities";
import type { CuratedRun } from "./curatedManhattanRuns";
import { DRAW_GALLERY_RUNS } from "./drawGallery";
import { browse } from "./galleryBrowse";
import { groupRuns } from "./runGroups";

/** the classics, from before we kept dates */
const OLDEST = Date.parse("2026-08-10");

/** everything in the Gallery: ours and the runners', without the logos (those are on Rewards) */
export const galleryRuns = (runners: CuratedRun[], likes: Map<string, string[]> | null) =>
  [...DRAW_GALLERY_RUNS.filter((run) => !run.brand), ...runners, ...CLASSIC_RUNS].filter((run) => !run.retired).map((run) => ({ ...run, added: run.added ?? OLDEST, likes: likes?.get(run.id)?.length ?? 0 }));

/** fewer likes than this says nothing about what a city likes */
export const LIKED_FROM = 3;
const PICKS = 3;

/** a city's most liked routes, or its newest while there are hardly any likes; one of each picture */
export function cityPicks(runs: ReturnType<typeof galleryRuns>, city: CityId) {
  const top = (sort: "liked" | "new") => groupRuns(browse(runs, { sort, length: "any", from: null, city })).map((g) => g[0]);
  const liked = top("liked").filter((r) => r.likes >= LIKED_FROM);
  return liked.length ? { liked: true, runs: liked.slice(0, PICKS) } : { liked: false, runs: top("new").slice(0, PICKS) };
}
