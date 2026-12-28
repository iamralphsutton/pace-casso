import { getRun } from "./allRuns";
import type { PublicProfile } from "./profiles";
import { runId } from "./social";

/**
 * DUMMY DATA, for presenting the site (Ralph, Dec 28 2026). None of these
 * people exist and nobody ran these runs. This file is the full list: they are
 * not in the database.
 *
 * TO REMOVE THEM ALL BEFORE LAUNCH: set DEMO_RUNNERS_ON to false.
 */
export const DEMO_RUNNERS_ON = true;

/** [route, New York day it was run, metres on the watch beyond the route itself] */
type Run = [routeId: string, day: string, extraM: number];
const PEOPLE: { slug: string; name: string; city: string; runs: Run[] }[] = [
  { slug: "de30000000000001", name: "Maya R.", city: "Brooklyn, NY", runs: [["draw-nike-short", "2026-12-26", 210], ["draw-gas", "2026-12-19", 140], ["draw-anchor", "2026-12-06", 380], ["catalog-heart", "2026-11-22", 260]] },
  { slug: "de30000000000002", name: "Chris D.", city: "Manhattan, NY", runs: [["draw-apple-short", "2026-12-27", 160], ["draw-mitsubishi", "2026-12-13", 230]] },
  { slug: "de30000000000003", name: "Priya S.", city: "Jersey City, NJ", runs: [["catalog-heart", "2026-12-24", 310], ["apple", "2026-12-12", 190], ["draw-gas-manhattan", "2026-12-03", 90]] },
  { slug: "de30000000000004", name: "Marcus T.", city: "Harlem, NY", runs: [["draw-rabbit", "2026-12-20", 640], ["catalog-elephant", "2026-12-05", 520], ["catalog-runner", "2026-11-21", 300], ["draw-wu-tang", "2026-11-14", 270], ["draw-apple", "2026-11-07", 340], ["draw-anchor", "2026-10-31", 260], ["catalog-heart", "2026-10-24", 220], ["draw-mitsubishi", "2026-10-17", 180], ["apple", "2026-10-10", 210], ["catalog-the-big-apple", "2026-10-03", 250], ["draw-gas-manhattan", "2026-09-26", 120]] },
  { slug: "de30000000000005", name: "Jen K.", city: "Astoria, NY", runs: [["draw-strava", "2026-12-21", 580], ["draw-mcdonalds", "2026-12-07", 410]] },
  { slug: "de30000000000006", name: "Danny O.", city: "Staten Island, NY", runs: [["draw-wu-tang", "2026-12-20", 350]] },
  { slug: "de30000000000007", name: "Sofia L.", city: "Bushwick, NY", runs: [["draw-nike", "2026-12-19", 420], ["draw-nike-short", "2026-12-10", 130], ["draw-frog", "2026-11-28", 610]] },
  { slug: "de30000000000008", name: "Andre W.", city: "Bed-Stuy, NY", runs: [["draw-smiley", "2026-12-13", 790], ["draw-gas", "2026-12-02", 110]] },
  { slug: "de30000000000009", name: "Hannah B.", city: "Hoboken, NJ", runs: [["draw-anchor", "2026-12-12", 290], ["catalog-the-big-apple", "2026-11-29", 330]] },
  { slug: "de3000000000000a", name: "Luis M.", city: "Jackson Heights, NY", runs: [["draw-mcdonalds", "2026-12-06", 370]] },
  { slug: "de3000000000000b", name: "Tara N.", city: "Lower East Side, NY", runs: [["draw-leaf", "2026-12-05", 560], ["draw-chanel", "2026-11-21", 450], ["draw-gas-manhattan", "2026-11-12", 80]] },
  { slug: "de3000000000000c", name: "Owen P.", city: "Park Slope, NY", runs: [["draw-umbrella", "2026-11-28", 620], ["catalog-runner", "2026-11-15", 240]] },
];

export const DEMO_RUNNERS: PublicProfile[] = !DEMO_RUNNERS_ON
  ? []
  : PEOPLE.map(({ slug, name, city, runs }) => ({
      slug,
      name,
      city,
      photo: null,
      first50: true,
      runs: runs.flatMap(([routeId, day, extraM]) => {
        const route = getRun(routeId);
        return route ? [{ id: runId(slug, `${routeId}:${day}`), brand: route.brand, routeId, title: route.title, at: Date.parse(`${day}T14:00:00Z`), runM: route.distanceKm * 1000 + extraM }] : [];
      }),
    }));
export const demoRunner = (slug: string) => DEMO_RUNNERS.find((p) => p.slug === slug) ?? null;
