import assert from "node:assert";
import { DRAW_GALLERY_RUNS } from "./drawGallery";
import { CLASSIC_RUNS } from "./allRuns";
import { groupRuns } from "./runGroups";

const r = (id: string, group?: string) => ({ id, group });
assert.deepStrictEqual(
  groupRuns([r("a", "x"), r("b"), r("c", "x"), r("d", "y")]).map((g) => g.map((x) => x.id)),
  [["a", "c"], ["b"], ["d"]],
);
assert.deepStrictEqual(groupRuns([]), []);

const all = [...DRAW_GALLERY_RUNS, ...CLASSIC_RUNS];
assert.strictEqual(new Set(all.map((x) => x.id)).size, all.length, "every id once");
// a group never mixes a company's logo (Rewards) with the Gallery, and its tabs can be told apart
for (const g of groupRuns(all)) {
  assert.strictEqual(new Set(g.map((x) => x.brand)).size, 1, g[0].id);
  assert.strictEqual(new Set(g.map((x) => (x.distanceKm / 1.609344).toFixed(1))).size, g.length, g[0].id);
}
// no two cards on one page with the same picture's name
for (const page of [all.filter((x) => !x.brand && !x.retired), all.filter((x) => x.brand)]) {
  const names = groupRuns(page).map((g) => g[0].title);
  assert.strictEqual(new Set(names).size, names.length);
}
console.log("runGroups ok");
