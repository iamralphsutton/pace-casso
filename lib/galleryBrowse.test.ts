import assert from "node:assert";
import { AREAS, browse, isLoop, kmAway, LENGTHS, type Item, type Length } from "./galleryBrowse";
import { cityAt } from "./cities";
import type { LatLng } from "./turnCues";

const box = (lat: number, lng: number): LatLng[] => [[lat, lng], [lat + 0.01, lng], [lat + 0.01, lng + 0.01], [lat, lng + 0.01], [lat, lng]];
const item = (id: string, mi: number, likes: number, added: number, coords = box(40.7, -73.95)): Item => ({ id, title: id, distanceKm: mi * 1.609344, likes, added, coords });
const runs = [item("long", 18, 2, 1), item("mid", 5, 0, 3, box(40.8, -73.95)), item("short", 3.1, 0, 2, box(40.6, -73.95)), item("ten", 10, 2, 3)];
const ids = (sort: Parameters<typeof browse>[1]["sort"], length: Length = "any", from: LatLng | null = null) => browse(runs, { sort, length, from }).map((r) => r.id);

assert.deepStrictEqual(ids("liked"), ["ten", "long", "short", "mid"], "equal likes: the shorter one first");
assert.deepStrictEqual(ids("short"), ["short", "mid", "ten", "long"]);
assert.deepStrictEqual(ids("new"), ["mid", "ten", "short", "long"]);
assert.deepStrictEqual(ids("near", "any", [40.81, -73.95]), ["mid", "ten", "long", "short"]);
assert.deepStrictEqual(ids("near"), ids("liked"), "no place yet");
// exactly 5 and 10 miles belong to one group each
assert.deepStrictEqual([ids("short", "under5"), ids("short", "mid"), ids("short", "over10")], [["short"], ["mid"], ["ten", "long"]]);
assert.strictEqual(browse(runs, { sort: "short", length: "any", from: null })[0].away, undefined);
assert.strictEqual(runs[0].id, "long", "the list itself is left alone");
assert.strictEqual(LENGTHS.any.to, Infinity);

// a loop can be started anywhere on it; a line only at its ends
const loop = box(40.7, -73.95);
assert.ok(isLoop(loop) && !isLoop(loop.slice(0, 4)));
assert.ok(kmAway(loop, [40.71, -73.95]) < 0.01);
const line: LatLng[] = [[40.7, -73.95], [40.72, -73.95], [40.74, -73.95]];
assert.ok(Math.abs(kmAway(line, [40.72, -73.95]) - 2.21) < 0.02);
assert.ok(Math.abs(kmAway([[40.7, -73.95], [40.7, -73.95]], [40.7, -73.94]) - 0.844) < 0.01, "a degree is shorter sideways");
assert.strictEqual(new Set(AREAS.map((a) => a.name)).size, AREAS.length);
for (const { at, name } of AREAS) assert.ok(cityAt(at), name);

// one city at a time
const lakeside = item("lake", 4, 9, 1, box(41.9, -87.65));
const both = (city: "nyc" | "chicago" | "sf" | null) => browse([...runs, lakeside], { sort: "short", length: "any", from: null, city }).map((r) => r.id);
assert.deepStrictEqual([both("chicago"), both("nyc"), both("sf"), both(null).length], [["lake"], ["short", "mid", "ten", "long"], [], 5]);
console.log("galleryBrowse ok");
