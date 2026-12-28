import assert from "node:assert";
import { cleanDrawn } from "./keepRoute";

const ok = [[40.72, -73.99], [40.73, -73.99], [40.73, -73.98]];
assert.deepStrictEqual(cleanDrawn(ok), ok);
assert.strictEqual(cleanDrawn([[40.72, -73.99], [40.7201, -73.99]]), null, "a dot, not a run");
assert.strictEqual(cleanDrawn([[40.72, -73.99], [40.9, -73.99]]), null, "a jump");
assert.strictEqual(cleanDrawn(Array.from({ length: 400 }, (_, i) => [40.72 + (i % 2) * 0.01, -73.99])), null, "over 100 km");
for (const bad of [null, "x", [], [[1]], [["a", 1], [2, 3]]]) assert.strictEqual(cleanDrawn(bad), null);
console.log("keepRoute ok");
