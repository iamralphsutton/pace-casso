import { cleanCity, type CityId } from "./cities";

/**
 * Which city the pages open in (Ralph, Dec 29: "set it once, and pick another
 * one only if you want it"):
 *   1. one picked on this visit
 *   2. the city on their profile; the Create and Gallery pages pass it on here
 *   3. the last one picked in this browser, for people without a profile
 */
const LAST = "pacecasso-city-v1";
const HOME = "pacecasso-home-city-v1";
const VISIT = "pacecasso-visit-city-v1";

export function loadPickedCity(): CityId | null {
  try {
    return cleanCity(window.sessionStorage.getItem(VISIT)) ?? cleanCity(window.localStorage.getItem(HOME)) ?? cleanCity(window.localStorage.getItem(LAST));
  } catch {
    return null;
  }
}

export function savePickedCity(city: CityId): void {
  try {
    window.sessionStorage.setItem(VISIT, city);
    window.localStorage.setItem(LAST, city);
  } catch {
    /* private mode: the city is in the links too */
  }
}

/** the city on their profile, null without one. A new one also ends what was picked on this visit */
export function setHomeCity(city: CityId | null): void {
  try {
    if (cleanCity(window.localStorage.getItem(HOME)) === city) return;
    if (city) {
      window.localStorage.setItem(HOME, city);
      window.sessionStorage.removeItem(VISIT);
    } else window.localStorage.removeItem(HOME);
  } catch {
    /* private mode */
  }
}
