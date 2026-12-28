import type { CuratedRun } from "./curatedManhattanRuns";
import { alongMeters, type LatLng } from "./turnCues";
import routes from "./data/draw-gallery-routes.json";

/**
 * Gallery routes that came out of /draw, chosen by Ralph (Dec 25). `brand`: a
 * company's logo, shown on /rewards and not in the gallery. None is a
 * visitor's upload. Coordinates: lib/data/draw-gallery-routes.json, the
 * engine's route with points that lie on a straight line dropped.
 */
const CARDS: { id: keyof typeof routes; title: string; icon: string; place: string; blurb: string; brand?: string; added?: string }[] = [
  { id: "draw-umbrella", title: "Umbrella", icon: "☂️", place: "East New York & City Line", blurb: "A half marathon and then some." },
  { id: "draw-rabbit", title: "Manhattan Rabbit", icon: "🐇", place: "Chelsea to the Lower East Side", blurb: "Ears by the Hudson, nose by the East River." },
  { id: "draw-anchor", title: "Downtown Anchor", icon: "⚓", place: "East Village to Chinatown", blurb: "Dropped right between two rivers." },
  { id: "draw-leaf", title: "The Leaf", icon: "🌿", place: "Chelsea to the Lower East Side", blurb: "Seven points, river to river. Take it easy on the corners." },
  { id: "draw-smiley", title: "Brooklyn Smiley", icon: "🙂", place: "Bed-Stuy, Williamsburg & Bushwick", blurb: "Long one. Smile through it." },
  { id: "draw-frog", title: "Downtown Frog", icon: "🐸", place: "Greenwich Village to the Lower East Side", blurb: "Eye on the Hudson, legs by the East River." },
  { id: "draw-wu-tang", title: "Wu-Tang", icon: "🐝", place: "Greenwich Village to Chinatown", blurb: "The W, right across downtown." },
  // short ones, 3 to 5 miles (Dec 28): each guessed right by an AI reviewer who saw only the line, and walked leg by leg by Mapbox
  { id: "draw-short-bolt", title: "Lightning Bolt", icon: "⚡", place: "Greenwich Village & SoHo", blurb: "Three miles. Done before your coffee gets cold.", added: "2026-12-28" },
  { id: "draw-short-fish", title: "Canarsie Fish", icon: "🐟", place: "Canarsie, Brooklyn", blurb: "Not far from the bay. Swim cap optional.", added: "2026-12-28" },
  { id: "draw-short-heart-astoria", title: "Astoria Heart", icon: "❤️", place: "Astoria, Queens", blurb: "Past the park and back, with love.", added: "2026-12-28" },
  { id: "draw-short-heart-uptown", title: "Uptown Heart", icon: "❤️", place: "East Harlem & Central Park", blurb: "A bit of Central Park, a lot of heart.", added: "2026-12-28" },
  { id: "draw-short-star", title: "Bay Ridge Star", icon: "⭐", place: "Bay Ridge & Dyker Heights", blurb: "Five points, under four miles. You're the star.", added: "2026-12-28" },
  { id: "draw-short-tshirt", title: "T-Shirt", icon: "👕", place: "Bed-Stuy & East Williamsburg", blurb: "Free race shirt. You just have to draw it.", added: "2026-12-28" },
  { id: "draw-short-ghost", title: "Williamsburg Ghost", icon: "👻", place: "Williamsburg, Brooklyn", blurb: "Boo. Extra good after dark.", added: "2026-12-28" },
  { id: "draw-short-bunny", title: "Village Bunny", icon: "🐰", place: "Greenwich Village to Chinatown", blurb: "The Rabbit's little cousin. Way fewer miles.", added: "2026-12-28" },

  { id: "draw-gas-manhattan", brand: "Gas Digital", title: "GAS Downtown", icon: "⛽", place: "Nolita & the Lower East Side", blurb: "Three big letters, just below Houston." },
  { id: "draw-gas", brand: "Gas Digital", title: "GAS Brooklyn", icon: "⛽", place: "East Flatbush, Brooklyn", blurb: "Same letters, shorter run. Good for lunch." },
  { id: "draw-gas-digital", brand: "Gas Digital", title: "Gas Digital", icon: "🎧", place: "Downtown Manhattan", blurb: "The whole logo: pump, hose and headphones." },
  { id: "draw-apple-short", brand: "Apple", title: "Apple", icon: "🍎", place: "Greenwich Village to Chinatown", blurb: "Bite, leaf, done. Ends where you started." },
  { id: "draw-apple", brand: "Apple", title: "Apple, the long one", icon: "🍎", place: "Greenwich Village to the Lower East Side", blurb: "Same apple, more miles." },
  { id: "draw-nike-short", brand: "Nike", title: "Nike", icon: "👟", place: "Bushwick, Brooklyn", blurb: "The whole swoosh on a weekday run." },
  { id: "draw-nike", brand: "Nike", title: "Nike, the long one", icon: "👟", place: "Bed-Stuy, Bushwick & Ridgewood", blurb: "One long swoosh from Brooklyn into Queens." },
  { id: "draw-mcdonalds", brand: "McDonald's", title: "McDonald's", icon: "🍟", place: "Jackson Heights & East Elmhurst, Queens", blurb: "The arches, over in Queens." },
  { id: "draw-strava", brand: "Strava", title: "Strava", icon: "🔺", place: "Astoria to Elmhurst, Queens", blurb: "Both peaks, the big one and the little one." },
  { id: "draw-chanel", brand: "Chanel", title: "Chanel", icon: "🖤", place: "Greenwich Village to Chinatown", blurb: "Two Cs, back to back, all over downtown." },
  { id: "draw-mitsubishi", brand: "Mitsubishi", title: "Mitsubishi", icon: "♦️", place: "Chelsea to the East Village", blurb: "Three diamonds that meet near Gramercy." },
];

export const DRAW_GALLERY_RUNS: CuratedRun[] = CARDS.map(({ id, title, icon, place, blurb, brand, added = "2026-12-25" }) => {
  const coords = routes[id] as LatLng[];
  const distanceKm = Math.round(alongMeters(coords)[coords.length - 1] / 100) / 10;
  return { id, title, icon, area: place, blurb, distanceKm, coords, fromDraw: true, brand, added: Date.parse(added) };
});

export function getDrawGalleryRun(id: string): CuratedRun | undefined {
  return DRAW_GALLERY_RUNS.find((r) => r.id === id);
}
