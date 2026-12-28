/**
 * Badges (Ralph, Dec 28: "more incentives to keep people coming back").
 * Worked out from someone's runs each time, never stored: a badge cannot get
 * out of step with the runs, and everyone's earlier runs count.
 *
 * - run: how many PCRs, whichever routes they are
 * - art: how many different drawings of their own they made AND ran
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
    name: at === 1 ? "New art" : `${at} new art`,
    how: at === 1 ? "Run a route you made" : `Run ${at} routes you made`,
  })),
];

type Ran = { routeId: string };
const count = (runs: Ran[]): Record<BadgeKind, number> => ({
  run: runs.length,
  art: new Set(runs.map((r) => r.routeId).filter((id) => id.startsWith("own-"))).size,
});

export function earnedBadges(runs: Ran[]): Badge[] {
  const have = count(runs);
  return BADGES.filter((b) => have[b.kind] >= b.at);
}
/** the best one of each kind, for a small card */
export function topBadges(runs: Ran[]): Badge[] {
  const got = earnedBadges(runs);
  return (["run", "art"] as const).flatMap((k) => got.filter((b) => b.kind === k).slice(-1));
}
/** what to go for next, one per kind: "3 more to 10 PCRs" */
export function nextBadges(runs: Ran[]): { badge: Badge; more: number }[] {
  const have = count(runs);
  return (["run", "art"] as const).flatMap((k) => {
    const badge = BADGES.find((b) => b.kind === k && b.at > have[k]);
    return badge ? [{ badge, more: badge.at - have[k] }] : [];
  });
}
