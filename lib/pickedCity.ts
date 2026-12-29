import { cleanCity, type CityId } from "./cities";

/** The city picked on the Create page (Dec 29), so nobody is asked twice. */
const KEY = "pacecasso-city-v1";

export function loadPickedCity(): CityId | null {
  try {
    return cleanCity(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function savePickedCity(city: CityId): void {
  try {
    window.localStorage.setItem(KEY, city);
  } catch {
    /* private mode: the city is in the links too */
  }
}
