import assert from "node:assert";
import { BADGES, earnedBadges, nextBadges, topBadges } from "./badges";

type Ran = Parameters<typeof earnedBadges>[0];
/** in spring, short, all the same route on one day: earns no extras */
const JUNE = Date.parse("2026-06-10T14:00:00Z");
const runs = (n: number, routeId = "draw-star"): Ran => Array.from({ length: n }, () => ({ routeId, at: JUNE, runM: 300 }));
const on = (...days: string[]): Ran => days.map((d) => ({ routeId: "a", at: Date.parse(d.length > 10 ? d : `${d}T14:00:00Z`), runM: 300 }));
const names = (r: Ran) => earnedBadges(r).map((b) => b.name);
const extras = (r: Ran, likes = 0) => earnedBadges(r, 0, likes).filter((b) => b.kind === "extra").map((b) => b.name);

assert.deepStrictEqual(names([]), []);
assert.deepStrictEqual(names(runs(1)), ["First PCR"]);
assert.deepStrictEqual(names(runs(9)), ["First PCR"]);
assert.deepStrictEqual(names(runs(10)), ["First PCR", "10 PCRs"]);
assert.deepStrictEqual(names(runs(100)), ["First PCR", "10 PCRs", "25 PCRs", "50 PCRs", "100 PCRs"]);

// routes in the Gallery, also without a single run; running your own drawing is a PCR like any other
const art = (n: number) => earnedBadges([], n).map((b) => b.name);
assert.deepStrictEqual(names(runs(2, "own-a")), ["First PCR"]);
assert.deepStrictEqual(art(1), ["Gallery PCR"]);
assert.deepStrictEqual(art(5), ["Gallery PCR", "5 Gallery PCRs"]);

// extras; days are New York's, whatever the clock says in London
assert.deepStrictEqual(extras(on("2026-12-01")), ["Winter PCR"]);
assert.deepStrictEqual(extras(on("2026-12-01T03:00:00Z")), [], "still November 30 in New York");
assert.deepStrictEqual(extras(on("2027-01-01")), ["Winter PCR", "New Year's PCR"]);
assert.deepStrictEqual(extras(on("2027-01-02T03:00:00Z")), ["Winter PCR", "New Year's PCR"], "the evening of January 1");
assert.deepStrictEqual(extras(on("2026-04-02", "2026-07-02", "2026-10-02")), []);
assert.deepStrictEqual(extras(on("2026-04-02", "2026-07-02", "2026-10-02", "2027-02-02")), ["Winter PCR", "All 4 seasons"]);
// Sunday, then the Monday right after it, then the Sunday at the end of the week after: three weeks
assert.deepStrictEqual(extras(on("2026-06-07", "2026-06-08", "2026-06-21")), ["3 weeks in a row"]);
assert.deepStrictEqual(extras(on("2026-06-08", "2026-06-14", "2026-06-15")), [], "two weeks");
assert.deepStrictEqual(extras(on("2026-06-01", "2026-06-08", "2026-06-22")), [], "a week missed");
assert.deepStrictEqual(extras([{ routeId: "a", at: JUNE, runM: 16_093 }]), [], "just short of 10 miles");
assert.deepStrictEqual(extras([{ routeId: "a", at: JUNE, runM: 16_094 }]), ["10-miler"]);
assert.deepStrictEqual(extras(Array.from({ length: 3 }, () => ({ routeId: "a", at: JUNE, runM: 14_065 }))), ["Marathon total"]);
assert.deepStrictEqual(extras(["a", "b", "c", "d", "e"].flatMap((id) => runs(1, id))), ["Explorer"]);
const logo = (brand: string) => ({ ...runs(1)[0], brand });
assert.deepStrictEqual(extras([logo("Nike"), logo("Nike"), logo("Apple"), ...runs(3)]), []);
assert.deepStrictEqual(extras([logo("Nike"), logo("Strava"), logo("Apple")]), ["Logo hunter"]);
assert.deepStrictEqual([extras([], 9), extras([], 10)], [[], ["Crowd favorite"]]);

assert.deepStrictEqual(topBadges(runs(12), 5).map((b) => b.name), ["10 PCRs", "5 Gallery PCRs"]);
assert.deepStrictEqual(topBadges([]), []);
assert.deepStrictEqual(nextBadges(runs(7)).map((n) => [n.badge.name, n.more]), [["10 PCRs", 3], ["Gallery PCR", 1]]);
assert.deepStrictEqual(nextBadges(runs(100)).map((n) => n.badge.name), ["Gallery PCR"], "nothing left to run for");
assert.strictEqual(new Set(BADGES.map((b) => b.name)).size, BADGES.length);
console.log("badges ok");
