import assert from "node:assert";
import { streetNames, stretchMiddles } from "./streetNames";
import type { LatLng } from "./turnCues";

// east 200 m, north 200 m, east 200 m
const K = 111320 * Math.cos((40.7 * Math.PI) / 180);
const at = (x: number, y: number): LatLng => [40.7 + y / 110540, -73.95 + x / K];
const line = [at(0, 0), at(100, 0), at(200, 0), at(200, 100), at(200, 200), at(300, 200), at(400, 200)];

assert.deepStrictEqual(stretchMiddles(line).map((s) => Math.round(s.m / 10) * 10), [100, 300, 500]);
assert.deepStrictEqual(stretchMiddles([at(0, 0), at(200, 0)]), []);

void (async () => {
  const legs = [
    { distance: 200, steps: [{ name: "A St", distance: 100 }, { name: "B Ave", distance: 85 }, { name: "", distance: 15 }, { name: "", distance: 0, maneuver: { type: "arrive" } }] },
    { distance: 200, steps: [{ name: "B Ave", distance: 100 }, { name: "Crosswalk", distance: 100 }] },
  ];
  // ends on a crossing, and "Crosswalk" is no street
  assert.deepStrictEqual(await streetNames(line, async () => ({ routes: [{ legs }] })), ["B Ave", null]);
  // it walked another way round: its streets are not ours
  assert.deepStrictEqual(await streetNames(line, async () => ({ routes: [{ legs: legs.map((l) => ({ ...l, distance: 400 })) }] })), [null, null]);
  // no answer, or a broken one
  assert.deepStrictEqual(await streetNames(line, async () => Promise.reject(new Error("offline"))), [null, null]);
  assert.deepStrictEqual(await streetNames(line, async () => ({})), [null, null]);
  // long routes are asked in parts of 25, each starting where the last one ended
  const stairs: LatLng[] = Array.from({ length: 61 }, (_, i) => at(Math.ceil(i / 2) * 100, Math.floor(i / 2) * 100));
  const asked: LatLng[][] = [];
  const names = await streetNames(stairs, async (c) => (asked.push(c), null));
  assert.strictEqual(names.length, 59);
  assert.deepStrictEqual(asked.map((c) => c.length), [25, 25, 12]);
  assert.deepStrictEqual(asked[0][24], asked[1][0]);
  console.log("streetNames ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
