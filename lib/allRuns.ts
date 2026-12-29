import { CURATED_MANHATTAN_RUNS, type CuratedRun } from "./curatedManhattanRuns";
import { DRAW_GALLERY_RUNS } from "./drawGallery";
import { REVERIFIED_CATALOG_IDS, VERIFIED_ROUTE_BANK_GALLERY_RUNS } from "./verifiedRouteBankGallery";

/** every route shown on Gallery and Rewards: any of them can go on a profile */
export const CLASSIC_RUNS: CuratedRun[] = [
  // only the heart is still in the Gallery (Dec 29): the others are long, hard to read or there twice
  ...CURATED_MANHATTAN_RUNS.filter((r) => (REVERIFIED_CATALOG_IDS as readonly string[]).includes(r.id)).map((r) => (r.id === "catalog-heart" ? { ...r, group: "heart" } : { ...r, retired: true })),
  ...VERIFIED_ROUTE_BANK_GALLERY_RUNS.map((r) => ({ ...r, retired: true })),
];
export const ALL_RUNS: CuratedRun[] = [...DRAW_GALLERY_RUNS, ...CLASSIC_RUNS];

/** where a route opens on its own map, ready to send to a watch; null for someone's own drawing */
export function runLink(id: string): string | null {
  // a runner's route in the Gallery
  if (id.startsWith("art-")) return `/gallery#${id}`;
  const run = getRun(id);
  return run && !run.retired ? `${run.brand ? "/rewards" : "/gallery"}#${id}` : null;
}

export const getRun = (id: string): CuratedRun | undefined => ALL_RUNS.find((r) => r.id === id);
