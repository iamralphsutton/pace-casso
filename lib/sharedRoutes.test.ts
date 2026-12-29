import assert from "node:assert";
import { ALL_RUNS } from "./allRuns";
import { memoryKv } from "./kv";
import { friendRun, shareRoute } from "./sharedRoutes";
import type { LatLng } from "./turnCues";

void (async () => {
  const kv = memoryKv();
  const line: LatLng[] = [[40.72, -73.99], [40.725, -73.99], [40.725, -73.985], [40.72, -73.99]];
  const id = await shareRoute(kv, line);
  assert.match(id ?? "", /^r-[0-9a-f]{16}$/);
  assert.strictEqual(await shareRoute(kv, line), id, "the same route has one link");
  const got = await friendRun(kv, id!);
  assert.deepStrictEqual(got?.points, line);
  assert.strictEqual(got?.title, null);
  assert.strictEqual(got?.city, "New York City");
  assert.ok(got!.km > 1.5 && got!.km < 2);
  // not routes
  for (const bad of [null, "x", [], [[40.72, -73.99]], [[40.72, -73.99], [41.9, -87.6]], [[40.72, -73.99], [40.7201, -73.99]]]) assert.strictEqual(await shareRoute(kv, bad), null);
  assert.strictEqual(await friendRun(kv, "r-0000000000000000"), null);
  assert.strictEqual(await friendRun(kv, "../x"), null);
  assert.strictEqual(await friendRun(null, id!), null);
  // a Gallery route needs no storage
  assert.strictEqual((await friendRun(null, ALL_RUNS[0].id))?.title, ALL_RUNS[0].title);
  console.log("sharedRoutes ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
