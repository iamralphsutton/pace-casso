import assert from "node:assert";
import { loadPickedCity, savePickedCity, setHomeCity } from "./pickedCity";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const win = { localStorage: store(), sessionStorage: store() };
Object.assign(globalThis, { window: win });

assert.strictEqual(loadPickedCity(), null, "a first visit knows nothing");
savePickedCity("sf");
win.sessionStorage = store();
assert.strictEqual(loadPickedCity(), "sf", "without a profile the last one is remembered");
setHomeCity("chicago");
assert.strictEqual(loadPickedCity(), "chicago", "the profile goes before the last one");
savePickedCity("dc");
setHomeCity("chicago");
assert.strictEqual(loadPickedCity(), "dc", "another one for now stays for this visit");
win.sessionStorage = store();
assert.strictEqual(loadPickedCity(), "chicago", "and the next visit is home again");
savePickedCity("dc");
setHomeCity("nyc");
assert.strictEqual(loadPickedCity(), "nyc", "a new home counts at once");
setHomeCity(null);
assert.strictEqual(loadPickedCity(), "dc", "signed out: back to the last one");
console.log("pickedCity ok");
