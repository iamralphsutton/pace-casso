import zips from "./data/zips.json";
import type { LatLng } from "./turnCues";

/**
 * The middle of each zip code in and around our cities (lib/cities.ts; US
 * Census, 2020 areas), so "Closest to me" works from a profile (Ralph, Dec 29). Only the
 * server reads this: the list is too long to send to a phone.
 */
export const cleanZip = (v: unknown): string | null => {
  const zip = typeof v === "string" ? v.trim().match(/^(\d{5})(-\d{4})?$/)?.[1] : undefined;
  return zip ?? null;
};

/** null for a zip code far from every route, or one with no homes in it */
export const zipPlace = (zip: string | undefined): LatLng | null => (zip && Object.hasOwn(zips, zip) ? ((zips as Record<string, number[]>)[zip] as LatLng) : null);
