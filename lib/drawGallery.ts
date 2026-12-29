import type { CuratedRun } from "./curatedManhattanRuns";
import { alongMeters, type LatLng } from "./turnCues";
import routes from "./data/draw-gallery-routes.json";

/**
 * Gallery routes that came out of /draw, chosen by Ralph (Dec 25). `brand`: a
 * company's logo, shown on /rewards and not in the gallery. None is a
 * visitor's upload. Coordinates: lib/data/draw-gallery-routes.json, the
 * engine's route with points that lie on a straight line dropped.
 */
const CARDS: { id: keyof typeof routes; title: string; icon: string; place: string; blurb: string; brand?: string; added?: string; group?: string; retired?: boolean }[] = [
  { id: "draw-umbrella", group: "umbrella", title: "Umbrella", icon: "☂️", place: "East New York & City Line", blurb: "A half marathon and then some." },
  { id: "draw-rabbit", retired: true, title: "Manhattan Rabbit", icon: "🐇", place: "Chelsea to the Lower East Side", blurb: "Ears by the Hudson, nose by the East River." },
  { id: "draw-anchor", group: "anchor", title: "Anchor", icon: "⚓", place: "East Village to Chinatown", blurb: "Dropped right between two rivers." },
  { id: "draw-leaf", retired: true, title: "The Leaf", icon: "🌿", place: "Chelsea to the Lower East Side", blurb: "Seven points, river to river. Take it easy on the corners." },
  { id: "draw-smiley", group: "smiley", title: "Smiley", icon: "🙂", place: "Bed-Stuy, Williamsburg & Bushwick", blurb: "Long one. Smile through it." },
  { id: "draw-frog", retired: true, title: "Downtown Frog", icon: "🐸", place: "Greenwich Village to the Lower East Side", blurb: "Eye on the Hudson, legs by the East River." },
  { id: "draw-wu-tang", retired: true, title: "Wu-Tang", icon: "🐝", place: "Greenwich Village to Chinatown", blurb: "The W, right across downtown." },
  // short ones, 3 to 5 miles (Dec 28): each guessed right by an AI reviewer who saw only the line, and walked leg by leg by Mapbox
  { id: "draw-short-bolt", title: "Lightning Bolt", icon: "⚡", place: "Greenwich Village & SoHo", blurb: "Three miles. Done before your coffee gets cold.", added: "2026-12-28" },
  { id: "draw-short-fish", title: "Canarsie Fish", icon: "🐟", place: "Canarsie, Brooklyn", blurb: "Not far from the bay. Swim cap optional.", added: "2026-12-28" },
  { id: "draw-short-heart-astoria", group: "heart", title: "Astoria Heart", icon: "❤️", place: "Astoria, Queens", blurb: "Past the park and back, with love.", added: "2026-12-28" },
  { id: "draw-short-heart-uptown", group: "heart", title: "Uptown Heart", icon: "❤️", place: "East Harlem & Central Park", blurb: "A bit of Central Park, a lot of heart.", added: "2026-12-28" },
  { id: "draw-short-star", title: "Bay Ridge Star", icon: "⭐", place: "Bay Ridge & Dyker Heights", blurb: "Five points, under four miles. You're the star.", added: "2026-12-28" },
  { id: "draw-short-tshirt", title: "T-Shirt", icon: "👕", place: "Bed-Stuy & East Williamsburg", blurb: "Free race shirt. You just have to draw it.", added: "2026-12-28" },
  { id: "draw-short-ghost", title: "Williamsburg Ghost", icon: "👻", place: "Williamsburg, Brooklyn", blurb: "Boo. Extra good after dark.", added: "2026-12-28" },
  { id: "draw-short-bunny", title: "Village Bunny", icon: "🐰", place: "Greenwich Village to Chinatown", blurb: "The Rabbit's little cousin. Way fewer miles.", added: "2026-12-28" },
  // drawn for the Gallery on Dec 29, 4 to 9 miles: each one guessed by an AI reviewer who saw only the line, and walked leg by leg by Mapbox
  { id: "draw-house", title: "Little House", icon: "🏠", place: "Bedford & East Williamsburg", blurb: "Four miles and you're home. Sort of.", added: "2026-12-29" },
  { id: "draw-martini", title: "Martini", icon: "🍸", place: "Bed-Stuy & Bushwick", blurb: "Run first. Then have the real one.", added: "2026-12-29" },
  { id: "draw-key", title: "The Key", icon: "🔑", place: "Flushing, Queens", blurb: "Don't lose this one.", added: "2026-12-29", group: "key" },
  { id: "draw-key-brooklyn", title: "The Key", icon: "🔑", place: "Fort Greene & Clinton Hill", blurb: "Same key, other borough.", added: "2026-12-29", group: "key" },
  { id: "draw-cactus", title: "Cactus", icon: "🌵", place: "Prospect Lefferts Gardens & Flatbush", blurb: "Six miles. Bring water.", added: "2026-12-29" },
  { id: "draw-tree", title: "Pine Tree", icon: "🌲", place: "Greenpoint & Williamsburg", blurb: "Smells better in the forest. Runs better here.", added: "2026-12-29", group: "tree" },
  { id: "draw-tree-flatbush", title: "Pine Tree", icon: "🌲", place: "East Flatbush, Brooklyn", blurb: "A bit taller than the one in Greenpoint.", added: "2026-12-29", group: "tree" },
  { id: "draw-sailboat", title: "Sailboat", icon: "⛵", place: "Whitestone & Flushing, Queens", blurb: "All sail, no wind needed.", added: "2026-12-29" },
  { id: "draw-snowman", title: "Snowman", icon: "⛄", place: "Fort Greene & Clinton Hill", blurb: "Good any time of year. Won't melt.", added: "2026-12-29" },
  { id: "draw-moon", title: "Half Moon", icon: "🌙", place: "East Village to Chinatown", blurb: "A night run, obviously.", added: "2026-12-29" },
  { id: "draw-tulip", title: "Tulip", icon: "🌷", place: "Williamsburg to Bedford", blurb: "Cheaper than a bouquet. More sweat.", added: "2026-12-29" },
  { id: "draw-bell", title: "The Bell", icon: "🔔", place: "East Flatbush & Crown Heights", blurb: "Ring it when you're done.", added: "2026-12-29" },
  { id: "draw-rocket", title: "Rocket", icon: "🚀", place: "Flushing, Queens", blurb: "Five, four, three, two, go.", added: "2026-12-29" },
  { id: "draw-bulb", title: "Light Bulb", icon: "💡", place: "SoHo to Two Bridges", blurb: "Best ideas come around mile three.", added: "2026-12-29" },
  { id: "draw-dog", title: "Good Dog", icon: "🐕", place: "Flatbush & Flatlands", blurb: "Take yours along. It's a loop.", added: "2026-12-29" },
  { id: "draw-bone", title: "Dog Bone", icon: "🦴", place: "Crown Heights, Brooklyn", blurb: "A treat for the dog people.", added: "2026-12-29" },
  { id: "draw-cat", title: "The Cat", icon: "🐈", place: "Gravesend, Brooklyn", blurb: "Sits there. Judges your pace.", added: "2026-12-29", group: "cat" },
  { id: "draw-cat-williamsburg", title: "The Cat", icon: "🐈", place: "Williamsburg to Clinton Hill", blurb: "Same cat, longer tail.", added: "2026-12-29", group: "cat" },
  { id: "draw-dino", title: "T. Rex", icon: "🦖", place: "Brownsville & East New York", blurb: "Tiny arms. Big legs. That's you now.", added: "2026-12-29" },
  { id: "draw-guitar", title: "Guitar", icon: "🎸", place: "Flatlands & East Flatbush", blurb: "Up the neck and back. Play it loud.", added: "2026-12-29" },
  { id: "draw-mug", title: "Hot Coffee", icon: "☕", place: "Crown Heights & Bed-Stuy", blurb: "With steam. Earn the refill.", added: "2026-12-29" },
  { id: "draw-plane", title: "Airplane", icon: "✈️", place: "Cypress Hills & City Line", blurb: "No middle seat.", added: "2026-12-29", group: "plane" },
  { id: "draw-plane-queens", title: "Airplane", icon: "✈️", place: "Flushing, Queens", blurb: "Longer flight. Still no snacks.", added: "2026-12-29", group: "plane" },
  { id: "draw-whale", title: "The Whale", icon: "🐋", place: "Brownsville & East New York", blurb: "Biggest catch in Brooklyn.", added: "2026-12-29" },
  { id: "draw-smiley-short", title: "Smiley", icon: "🙂", place: "SoHo to Chinatown", blurb: "Try not to smile back.", added: "2026-12-29", group: "smiley" },
  { id: "draw-smiley-mid", title: "Smiley", icon: "🙂", place: "Greenwich Village to Chinatown", blurb: "A slightly bigger grin.", added: "2026-12-29", group: "smiley" },
  { id: "draw-anchor-queens", title: "Anchor", icon: "⚓", place: "Flushing & Fresh Meadows, Queens", blurb: "Drops right in the middle of Queens.", added: "2026-12-29", group: "anchor" },
  { id: "draw-umbrella-short", title: "Umbrella", icon: "☂️", place: "Cypress Hills & Ozone Park", blurb: "For days like today.", added: "2026-12-29", group: "umbrella" },

  { id: "draw-gas-manhattan", group: "gas", brand: "Gas Digital", title: "GAS Downtown", icon: "⛽", place: "Nolita & the Lower East Side", blurb: "Three big letters, just below Houston." },
  { id: "draw-gas", group: "gas", brand: "Gas Digital", title: "GAS Brooklyn", icon: "⛽", place: "East Flatbush, Brooklyn", blurb: "Same letters, shorter run. Good for lunch." },
  { id: "draw-gas-digital", brand: "Gas Digital", title: "Gas Digital", icon: "🎧", place: "Downtown Manhattan", blurb: "The whole logo: pump, hose and headphones." },
  { id: "draw-apple-short", group: "apple-logo", brand: "Apple", title: "Apple", icon: "🍎", place: "Greenwich Village to Chinatown", blurb: "Bite, leaf, done. Ends where you started." },
  { id: "draw-apple", group: "apple-logo", brand: "Apple", title: "Apple, the long one", icon: "🍎", place: "Greenwich Village to the Lower East Side", blurb: "Same apple, more miles." },
  { id: "draw-nike-short", group: "nike", brand: "Nike", title: "Nike", icon: "👟", place: "Bushwick, Brooklyn", blurb: "The whole swoosh on a weekday run." },
  { id: "draw-nike", group: "nike", brand: "Nike", title: "Nike, the long one", icon: "👟", place: "Bed-Stuy, Bushwick & Ridgewood", blurb: "One long swoosh from Brooklyn into Queens." },
  { id: "draw-mcdonalds", brand: "McDonald's", title: "McDonald's", icon: "🍟", place: "Jackson Heights & East Elmhurst, Queens", blurb: "The arches, over in Queens." },
  { id: "draw-strava", brand: "Strava", title: "Strava", icon: "🔺", place: "Astoria to Elmhurst, Queens", blurb: "Both peaks, the big one and the little one." },
  { id: "draw-chanel", brand: "Chanel", title: "Chanel", icon: "🖤", place: "Greenwich Village to Chinatown", blurb: "Two Cs, back to back, all over downtown." },
  { id: "draw-mitsubishi", brand: "Mitsubishi", title: "Mitsubishi", icon: "♦️", place: "Chelsea to the East Village", blurb: "Three diamonds that meet near Gramercy." },
];

export const DRAW_GALLERY_RUNS: CuratedRun[] = CARDS.map(({ id, title, icon, place, blurb, brand, group, retired, added = "2026-12-25" }) => {
  const coords = routes[id] as LatLng[];
  const distanceKm = Math.round(alongMeters(coords)[coords.length - 1] / 100) / 10;
  return { id, title, icon, area: place, blurb, distanceKm, coords, fromDraw: true, brand, group, retired, added: Date.parse(added) };
});

export function getDrawGalleryRun(id: string): CuratedRun | undefined {
  return DRAW_GALLERY_RUNS.find((r) => r.id === id);
}
