import assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { CITIES, CITY_IDS, cityAt, cityNamed, cleanCity } from "./cities";

for (const id of CITY_IDS) assert.strictEqual(cityAt([...CITIES[id].center]), id);
assert.deepStrictEqual([cityAt([40.8615, -73.8905]), cityAt([34.05, -118.24]), cityAt([39.29, -76.61])], ["nyc", null, "dc"], "the Bronx, Los Angeles, Baltimore");
assert.deepStrictEqual(["chicago", "boston", "", null, "toString", 3].map(cleanCity), ["chicago", null, null, null, null, null]);
// every city on the site has a street map, and the engine knows it by the same name
const engine = readFileSync("scripts/geometry/city.py", "utf8");
for (const id of CITY_IDS) {
  assert.ok(engine.includes(`"${id}": (`), id);
  if (id !== "nyc") assert.ok(existsSync(`scripts/geometry/cities/${id}.json`), id);
}
// what people type as their home city
for (const id of CITY_IDS) assert.strictEqual(cityNamed(CITIES[id].name), id);
assert.deepStrictEqual(["New York", "NYC", "new york, ny", "Brooklyn, NY", "Chicago, IL", "san francisco", "SF", "Washington D.C.", "DC"].map(cityNamed), ["nyc", "nyc", "nyc", "nyc", "chicago", "sf", "sf", "dc", "dc"]);
assert.deepStrictEqual(["Boston", "", undefined, "toString", "West Chicago Heights"].map(cityNamed), [null, null, null, null, null]);
console.log("cities ok");
