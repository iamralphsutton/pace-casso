import { CITY_IDS, type CityId } from "./cities";
import { kv } from "./kv";

/**
 * Is the drawing helper (scripts/perceptual/worker.ts, a program on one PC)
 * running? Each time it asks for work it leaves a mark that runs out by
 * itself: after 6 minutes when idle (it asks every 30 s), after 20 when it
 * goes off to draw (it gives up on a drawing after 12).
 */
const KEY = "draw:helper-seen";
let marked = 0;

export async function helperSeen(state: "idle" | "drawing" | "back"): Promise<void> {
  // not at every idle ask: that would double the storage requests of a helper with nothing to do
  if (state === "idle" && Date.now() - marked < 3 * 60_000) return;
  marked = Date.now();
  await kv()
    ?.set(KEY, String(marked), (state === "drawing" ? 20 : 6) * 60)
    .catch(() => {
      marked = 0;
    });
}

const CITIES_KEY = "draw:helper-cities";
let told = { cities: "", at: 0 };

/**
 * The cities the helper has streets for, as it says itself at every ask. One
 * started before Dec 29 says nothing and would draw a Chicago picture in New
 * York, so the page offers only what is kept here (New York when nothing is).
 */
export async function helperTold(header: string | null): Promise<CityId[]> {
  const said = (header ?? "").split(",");
  const has = CITY_IDS.filter((c) => c === "nyc" || said.includes(c));
  // said again now and then: another server may have heard an older helper in between
  if (told.cities !== has.join() || Date.now() - told.at > 3 * 60_000) {
    told = { cities: has.join(), at: Date.now() };
    await kv()
      ?.set(CITIES_KEY, told.cities, 90 * 86_400)
      .catch(() => {
        told.at = 0;
      });
  }
  return has;
}

export async function helperCities(): Promise<CityId[]> {
  const kept = (await kv()?.get(CITIES_KEY).catch(() => null)) ?? "";
  return CITY_IDS.filter((c) => c === "nyc" || kept.split(",").includes(c));
}

/** false when we cannot tell */
export async function helperAway(): Promise<boolean> {
  const store = kv();
  if (!store) return false;
  return (await store.get(KEY).catch(() => "unknown")) === null;
}
