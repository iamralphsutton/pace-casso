/**
 * Badges (Ralph, Dec 28: "more incentives to keep people coming back").
 * Worked out from someone's runs, Gallery routes and likes each time, never stored: a badge cannot get
 * out of step with them, and everyone's earlier runs count.
 *
 * - run: how many PCRs, whichever routes they are
 * - art: how many of the routes they made are in the Gallery (Ralph approves each one)
 * - extra: one-offs, see EXTRA
 */
export type BadgeKind = "run" | "art" | "extra";
/** big, under: what the seal says */
export type Badge = { kind: BadgeKind; at: number; name: string; how: string; big: string; under: string };
/** at: when it was run, ms. brand: the company, when the route is a logo with a reward */
type Ran = { routeId: string; at: number; runM: number; brand?: string };

const RUN = [1, 10, 25, 50, 100];
const ART = [1, 5, 10];
const MILE = 1609.344;

/** the routes are all in New York, so the day is New York's: "2027-01-01" */
const nyDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const month = (r: Ran) => Number(nyDay.format(r.at).slice(5, 7));
/** weeks since 1970, starting on Mondays */
const week = (r: Ran) => Math.floor((Date.parse(nyDay.format(r.at)) / 86_400_000 + 3) / 7);
const different = (values: unknown[]) => new Set(values).size;
const inARow = (weeks: number[], n: number) => {
  const all = new Set(weeks);
  return weeks.some((w) => Array.from({ length: n }, (_, i) => w + i).every((x) => all.has(x)));
};

const EXTRA: { name: string; how: string; big: string; under: string; won: (runs: Ran[], likes: number) => boolean }[] = [
  { name: "Winter PCR", how: "Run a route in December, January or February", big: "BRR", under: "WINTER", won: (r) => r.some((x) => [12, 1, 2].includes(month(x))) },
  { name: "New Year's PCR", how: "Run a route on January 1", big: "1/1", under: "NEW YEAR", won: (r) => r.some((x) => nyDay.format(x.at).endsWith("-01-01")) },
  // Dec-Feb is one season, Mar-May the next
  { name: "All 4 seasons", how: "Run a route in winter, spring, summer and fall", big: "4", under: "SEASONS", won: (r) => different(r.map((x) => Math.floor((month(x) % 12) / 3))) === 4 },
  { name: "3 weeks in a row", how: "Run a route 3 weeks in a row", big: "3", under: "WEEKS", won: (r) => inARow(r.map(week), 3) },
  { name: "10-miler", how: "Run 10 miles or more in one PCR", big: "10", under: "MILES", won: (r) => r.some((x) => x.runM >= 10 * MILE) },
  { name: "Marathon total", how: "Run 26.2 miles of PCRs in all", big: "26.2", under: "MILES", won: (r) => r.reduce((s, x) => s + x.runM, 0) >= 42_195 },
  { name: "Explorer", how: "Run 5 different routes", big: "5", under: "ROUTES", won: (r) => different(r.map((x) => x.routeId)) >= 5 },
  { name: "Logo hunter", how: "Run 3 different companies' logos", big: "3", under: "LOGOS", won: (r) => different(r.flatMap((x) => x.brand ?? [])) >= 3 },
  { name: "Crowd favorite", how: "Get 10 likes on your runs and Gallery routes", big: "10", under: "LIKES", won: (_, likes) => likes >= 10 },
];

export const BADGES: Badge[] = [
  ...RUN.map((at): Badge => ({ kind: "run", at, name: at === 1 ? "First PCR" : `${at} PCRs`, how: at === 1 ? "Run your first route" : `Run ${at} routes`, big: at === 1 ? "1ST" : String(at), under: at === 1 ? "PCR" : "PCRS" })),
  ...ART.map((at): Badge => ({
    kind: "art",
    at,
    name: at === 1 ? "Gallery PCR" : `${at} Gallery PCRs`,
    how: at === 1 ? "Get a route in the Gallery" : `Get ${at} routes in the Gallery`,
    big: at === 1 ? "1ST" : String(at),
    under: "GALLERY",
  })),
  ...EXTRA.map(({ name, how, big, under }, at): Badge => ({ kind: "extra", at, name, how, big, under })),
];

/** `art`: how many of their routes are in the Gallery */
export function earnedBadges(runs: Ran[], art = 0, likes = 0): Badge[] {
  return BADGES.filter((b) => (b.kind === "extra" ? EXTRA[b.at].won(runs, likes) : (b.kind === "run" ? runs.length : art) >= b.at));
}
/** the best one of each kind that counts up, for a small card */
export function topBadges(runs: Ran[], art?: number): Badge[] {
  const got = earnedBadges(runs, art);
  return (["run", "art"] as const).flatMap((k) => got.filter((b) => b.kind === k).slice(-1));
}
/** what to go for next, one per kind that counts up: "3 more to 10 PCRs" */
export function nextBadges(runs: Ran[], art = 0): { badge: Badge; more: number }[] {
  return (["run", "art"] as const).flatMap((k) => {
    const have = k === "run" ? runs.length : art;
    const badge = BADGES.find((b) => b.kind === k && b.at > have);
    return badge ? [{ badge, more: badge.at - have }] : [];
  });
}
