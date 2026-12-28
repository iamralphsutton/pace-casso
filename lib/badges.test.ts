import assert from "node:assert";
import { BADGES, earnedBadges, nextBadges, topBadges } from "./badges";

const runs = (n: number, id = "draw-nike") => Array.from({ length: n }, () => ({ routeId: id }));
const names = (r: { routeId: string }[]) => earnedBadges(r).map((b) => b.name);

assert.deepStrictEqual(names([]), []);
assert.deepStrictEqual(names(runs(1)), ["First PCR"]);
assert.deepStrictEqual(names(runs(9)), ["First PCR"]);
assert.deepStrictEqual(names(runs(10)), ["First PCR", "10 PCRs"]);
assert.deepStrictEqual(names(runs(100)), ["First PCR", "10 PCRs", "25 PCRs", "50 PCRs", "100 PCRs"]);

// routes in the Gallery, also without a single run; running your own drawing is a PCR like any other
const art = (n: number) => earnedBadges([], n).map((b) => b.name);
assert.deepStrictEqual(names(runs(2, "own-a")), ["First PCR"]);
assert.deepStrictEqual(art(1), ["New art"]);
assert.deepStrictEqual(art(5), ["New art", "5 new art"]);

assert.deepStrictEqual(topBadges(runs(12), 5).map((b) => b.name), ["10 PCRs", "5 new art"]);
assert.deepStrictEqual(topBadges([]), []);
assert.deepStrictEqual(nextBadges(runs(7)).map((n) => [n.badge.name, n.more]), [["10 PCRs", 3], ["New art", 1]]);
assert.deepStrictEqual(nextBadges(runs(100)).map((n) => n.badge.name), ["New art"], "nothing left to run for");
assert.strictEqual(new Set(BADGES.map((b) => b.name)).size, BADGES.length);
console.log("badges ok");
