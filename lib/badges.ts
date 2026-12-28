/**
 * Badges (Ralph, Dec 28: "more incentives to keep people coming back").
 * Worked out from someone's runs and Gallery routes each time, never stored: a badge cannot get
 * out of step with them, and everyone's earlier runs count.
 *
 * - run: how many PCRs, whichever routes they are
 * - art: how many of the routes they made are in the Gallery (Ralph approves each one)
 */
export type BadgeKind = "run" | "art";
export type Badge = { kind: BadgeKind; at: number; name: string; how: string };

const RUN = [1, 10, 25, 50, 100];
const ART = [1, 5, 10];
export const BADGES: Badge[] = [
  ...RUN.map((at): Badge => ({ kind: "run", at, name: at === 1 ? "First PCR" : `${at} PCRs`, how: at === 1 ? "Run your first route" : `Run ${at} routes` })),
  ...ART.map((at): Badge => ({
    kind: "art",
    at,
    name: at === 1 ? "Gallery PCR" : `${at} Gallery PCRs`,
    how: at === 1 ? "Get a route in the Gallery" : `Get ${at} routes in the Gallery`,
  })),
];

type Ran = { routeId: string };
type Have = Record<BadgeKind, number>;
/** `art`: how many of their routes are in the Gallery */
const has = (runs: Ran[], art = 0): Have => ({ run: runs.length, art });

export function earnedBadges(runs: Ran[], art?: number): Badge[] {
  const have = has(runs, art);
  return BADGES.filter((b) => have[b.kind] >= b.at);
}
/** the best one of each kind, for a small card */
export function topBadges(runs: Ran[], art?: number): Badge[] {
  const got = earnedBadges(runs, art);
  return (["run", "art"] as const).flatMap((k) => got.filter((b) => b.kind === k).slice(-1));
}
/** what to go for next, one per kind: "3 more to 10 PCRs" */
export function nextBadges(runs: Ran[], art?: number): { badge: Badge; more: number }[] {
  const have = has(runs, art);
  return (["run", "art"] as const).flatMap((k) => {
    const badge = BADGES.find((b) => b.kind === k && b.at > have[k]);
    return badge ? [{ badge, more: badge.at - have[k] }] : [];
  });
}
