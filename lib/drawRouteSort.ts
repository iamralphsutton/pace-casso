/**
 * The order of the versions on the /draw results page (Ralph, Nov 9: "sort by
 * BEST or by DISTANCE, and show the top 5 that get delivered").
 *
 * "Best" is the engine's match score, highest first. Jobs from before Nov 9
 * carry no score; their delivered order was already best first ("Our pick",
 * then the shorter one), so that order stands in for the ranking.
 */

export type DrawSort = "best" | "distance";

export type RankedRoute<R> = {
  route: R;
  /** 0 = the best match, whatever order the page is showing */
  rank: number;
  /** position as delivered; stable, so it can key the card and its map */
  index: number;
};

type Sortable = { km: number; score?: number; label?: string };

/**
 * How good a route looks, for ordering (Dec 27). With routes from both engines
 * on the page the match score alone will not do: it marks the second engine's
 * routes ("new") down for bending the drawing to the streets, and it is a
 * little kind to short ones. Two blind AI reviewers rated all 55 routes of 8
 * logos; with this the starred route's rating went from 6.5 to 6.9 of 10, and
 * the order agreed with theirs better (0.50 -> 0.63). Over 27 km, longer earns nothing.
 */
const NEW_BONUS = 0.18;
const LENGTH_WEIGHT = 0.1;
const LENGTH_CAP_KM = 27;
function looks(r: Sortable): number {
  return (r.score ?? 0) + (r.label === "new" ? NEW_BONUS : 0) + LENGTH_WEIGHT * Math.log(Math.min(Math.max(r.km, 1), LENGTH_CAP_KM) / LENGTH_CAP_KM);
}

/** true when every route carries a match score (jobs since Nov 9) */
export function routesScored(routes: Sortable[]): boolean {
  return routes.length > 0 && routes.every((r) => typeof r.score === "number" && Number.isFinite(r.score));
}

/** best match first */
export function rankDrawRoutes<R extends Sortable>(routes: R[]): RankedRoute<R>[] {
  const order = routes.map((route, index) => ({ route, index }));
  if (routesScored(routes)) {
    // one engine only (word logos, older jobs): its own match score, as before
    const value = routes.some((r) => r.label === "new") ? looks : (r: Sortable) => r.score ?? 0;
    order.sort((a, b) => value(b.route) - value(a.route) || a.index - b.index);
  }
  return order.map((o, rank) => ({ ...o, rank }));
}

/** 15 miles: a run most people can do in one go; the star goes to the best match at or under this */
export const RUNNABLE_KM = 24.14;

/**
 * The delivered index of the starred version: the best match of 15 miles or
 * less, or the best match overall when every version is longer. Null for
 * unscored (older) jobs. From Dec 11 to 29 the star stayed on the best looking
 * route whatever its length (blind raters liked those a little better, 6.9
 * against 6.7); then Ralph's own logo came back with the star on 36 miles.
 */
export function pickIndex<R extends Sortable>(ranked: RankedRoute<R>[]): number | null {
  if (!routesScored(ranked.map((r) => r.route))) return null;
  const byRank = [...ranked].sort((a, b) => a.rank - b.rank);
  return (byRank.find((r) => r.route.km <= RUNNABLE_KM) ?? byRank[0]).index;
}

/** six miles: a run for a normal day (Ralph, Dec 29: pictures came back at 10 miles and up) */
export const SHORT_KM = 9.7;

/** the best match of six miles or less, when the star is longer than that; shown as "Short run" */
export function shortRunIndex<R extends Sortable>(ranked: RankedRoute<R>[], pick: number | null): number | null {
  if (!routesScored(ranked.map((r) => r.route))) return null;
  const star = ranked.find((r) => r.index === pick);
  if (!star || star.route.km <= SHORT_KM) return null;
  return [...ranked].sort((a, b) => a.rank - b.rank).find((r) => r.route.km <= SHORT_KM)?.index ?? null;
}

/** the best `max` routes; the best one of 15 miles or less and the best short one are always among them, whatever they scored beside longer ones */
export function bestRoutes<R extends Sortable>(routes: R[], max: number): R[] {
  const all = rankDrawRoutes(routes).map((r) => r.route);
  const must = new Set([all.find((r) => r.km <= RUNNABLE_KM), all.find((r) => r.km <= SHORT_KM)].filter((r) => r !== undefined));
  let free = max - must.size;
  return all.filter((r) => must.has(r) || free-- > 0);
}

/**
 * The ranked routes in the order the page shows them; distance = shortest
 * first. `first` (the starred version's index) leads the best-match order,
 * with `second` (the short run) behind it.
 */
export function sortDrawRoutes<R extends Sortable>(
  ranked: RankedRoute<R>[],
  mode: DrawSort,
  first: number | null = null,
  second: number | null = null,
): RankedRoute<R>[] {
  if (mode === "best") {
    const lead = (r: RankedRoute<R>) => (r.index === first ? 0 : r.index === second ? 1 : 2);
    return [...ranked].sort((a, b) => lead(a) - lead(b) || a.rank - b.rank);
  }
  return [...ranked].sort((a, b) => a.route.km - b.route.km || a.rank - b.rank);
}
