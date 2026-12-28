import assert from "node:assert";
import { existsSync } from "node:fs";
import { runLink } from "./allRuns";
import { DEMO_RUNNERS, DEMO_RUNNERS_ON, demoRunner } from "./demoRunners";

assert.strictEqual(DEMO_RUNNERS.length, DEMO_RUNNERS_ON ? 12 : 0);
assert.strictEqual(new Set(DEMO_RUNNERS.map((p) => p.slug)).size, DEMO_RUNNERS.length);
for (const p of DEMO_RUNNERS) {
  assert.match(p.slug, /^[0-9a-f]{16}$/);
  assert.strictEqual(demoRunner(p.slug), p);
  assert.ok(p.runs.length > 0, p.name);
  for (const r of p.runs) {
    assert.ok(Number.isFinite(r.at) && r.runM > 1000, `${p.name}: ${r.routeId}`);
    assert.ok(existsSync(`public/curated/${r.routeId}.png`), `no picture for ${r.routeId}`);
  }
}
assert.strictEqual(DEMO_RUNNERS.reduce((n, p) => n + p.runs.length, 0), DEMO_RUNNERS_ON ? 30 : 0, "a route id is misspelled");
assert.strictEqual(demoRunner("nope"), null);
assert.strictEqual(runLink("draw-nike"), "/rewards#draw-nike");
assert.strictEqual(runLink("catalog-heart"), "/gallery#catalog-heart");
assert.strictEqual(runLink("own-1234"), null, "someone's own drawing has no public map");
console.log("demoRunners ok");
