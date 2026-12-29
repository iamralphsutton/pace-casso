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
  { id: "draw-short-fish", group: "fish", title: "Canarsie Fish", icon: "🐟", place: "Canarsie, Brooklyn", blurb: "Not far from the bay. Swim cap optional.", added: "2026-12-28" },
  { id: "draw-short-heart-astoria", group: "heart", title: "Astoria Heart", icon: "❤️", place: "Astoria, Queens", blurb: "Past the park and back, with love.", added: "2026-12-28" },
  { id: "draw-short-heart-uptown", group: "heart", title: "Uptown Heart", icon: "❤️", place: "East Harlem & Central Park", blurb: "A bit of Central Park, a lot of heart.", added: "2026-12-28" },
  { id: "draw-short-star", title: "Bay Ridge Star", icon: "⭐", place: "Bay Ridge & Dyker Heights", blurb: "Five points, under four miles. You're the star.", added: "2026-12-28" },
  { id: "draw-short-tshirt", title: "T-Shirt", icon: "👕", place: "Bed-Stuy & East Williamsburg", blurb: "Free race shirt. You just have to draw it.", added: "2026-12-28" },
  { id: "draw-short-ghost", title: "Williamsburg Ghost", icon: "👻", place: "Williamsburg, Brooklyn", blurb: "Boo. Extra good after dark.", added: "2026-12-28" },
  { id: "draw-short-bunny", title: "Village Bunny", icon: "🐰", place: "Greenwich Village to Chinatown", blurb: "The Rabbit's little cousin. Way fewer miles.", added: "2026-12-28" },
  // drawn for the Gallery on Dec 29, 4 to 9 miles: each one guessed by an AI reviewer who saw only the line, and walked leg by leg by Mapbox
  { id: "draw-house", group: "house", title: "Little House", icon: "🏠", place: "Bedford & East Williamsburg", blurb: "Four miles and you're home. Sort of.", added: "2026-12-29" },
  { id: "draw-martini", group: "martini", title: "Martini", icon: "🍸", place: "Bed-Stuy & Bushwick", blurb: "Run first. Then have the real one.", added: "2026-12-29" },
  { id: "draw-key", title: "The Key", icon: "🔑", place: "Flushing, Queens", blurb: "Don't lose this one.", added: "2026-12-29", group: "key" },
  { id: "draw-key-brooklyn", title: "The Key", icon: "🔑", place: "Fort Greene & Clinton Hill", blurb: "Same key, other borough.", added: "2026-12-29", group: "key" },
  { id: "draw-cactus", group: "cactus", title: "Cactus", icon: "🌵", place: "Prospect Lefferts Gardens & Flatbush", blurb: "Six miles. Bring water.", added: "2026-12-29" },
  { id: "draw-tree", title: "Pine Tree", icon: "🌲", place: "Greenpoint & Williamsburg", blurb: "Smells better in the forest. Runs better here.", added: "2026-12-29", group: "tree" },
  { id: "draw-tree-flatbush", title: "Pine Tree", icon: "🌲", place: "East Flatbush, Brooklyn", blurb: "A bit taller than the one in Greenpoint.", added: "2026-12-29", group: "tree" },
  { id: "draw-sailboat", group: "sailboat", title: "Sailboat", icon: "⛵", place: "Whitestone & Flushing, Queens", blurb: "All sail, no wind needed.", added: "2026-12-29" },
  { id: "draw-snowman", group: "snowman", title: "Snowman", icon: "⛄", place: "Fort Greene & Clinton Hill", blurb: "Good any time of year. Won't melt.", added: "2026-12-29" },
  { id: "draw-moon", title: "Half Moon", icon: "🌙", place: "East Village to Chinatown", blurb: "A night run, obviously.", added: "2026-12-29" },
  { id: "draw-tulip", title: "Tulip", icon: "🌷", place: "Williamsburg to Bedford", blurb: "Cheaper than a bouquet. More sweat.", added: "2026-12-29" },
  { id: "draw-bell", group: "bell", title: "The Bell", icon: "🔔", place: "East Flatbush & Crown Heights", blurb: "Ring it when you're done.", added: "2026-12-29" },
  { id: "draw-rocket", group: "rocket", title: "Rocket", icon: "🚀", place: "Flushing, Queens", blurb: "Five, four, three, two, go.", added: "2026-12-29" },
  { id: "draw-bulb", title: "Light Bulb", icon: "💡", place: "SoHo to Two Bridges", blurb: "Best ideas come around mile three.", added: "2026-12-29" },
  { id: "draw-dog", group: "dog", title: "Good Dog", icon: "🐕", place: "Flatbush & Flatlands", blurb: "Take yours along. It's a loop.", added: "2026-12-29" },
  { id: "draw-bone", title: "Dog Bone", icon: "🦴", place: "Crown Heights, Brooklyn", blurb: "A treat for the dog people.", added: "2026-12-29" },
  { id: "draw-cat", title: "The Cat", icon: "🐈", place: "Gravesend, Brooklyn", blurb: "Sits there. Judges your pace.", added: "2026-12-29", group: "cat" },
  { id: "draw-cat-williamsburg", title: "The Cat", icon: "🐈", place: "Williamsburg to Clinton Hill", blurb: "Same cat, longer tail.", added: "2026-12-29", group: "cat" },
  { id: "draw-dino", title: "T. Rex", icon: "🦖", place: "Brownsville & East New York", blurb: "Tiny arms. Big legs. That's you now.", added: "2026-12-29" },
  { id: "draw-guitar", group: "guitar", title: "Guitar", icon: "🎸", place: "Flatlands & East Flatbush", blurb: "Up the neck and back. Play it loud.", added: "2026-12-29" },
  { id: "draw-mug", group: "mug", title: "Hot Coffee", icon: "☕", place: "Crown Heights & Bed-Stuy", blurb: "With steam. Earn the refill.", added: "2026-12-29" },
  { id: "draw-plane", title: "Airplane", icon: "✈️", place: "Cypress Hills & City Line", blurb: "No middle seat.", added: "2026-12-29", group: "plane" },
  { id: "draw-plane-queens", title: "Airplane", icon: "✈️", place: "Flushing, Queens", blurb: "Longer flight. Still no snacks.", added: "2026-12-29", group: "plane" },
  { id: "draw-whale", title: "The Whale", icon: "🐋", place: "Brownsville & East New York", blurb: "Biggest catch in Brooklyn.", added: "2026-12-29" },
  { id: "draw-smiley-short", title: "Smiley", icon: "🙂", place: "SoHo to Chinatown", blurb: "Try not to smile back.", added: "2026-12-29", group: "smiley" },
  { id: "draw-smiley-mid", title: "Smiley", icon: "🙂", place: "Greenwich Village to Chinatown", blurb: "A slightly bigger grin.", added: "2026-12-29", group: "smiley" },
  { id: "draw-anchor-queens", title: "Anchor", icon: "⚓", place: "Flushing & Fresh Meadows, Queens", blurb: "Drops right in the middle of Queens.", added: "2026-12-29", group: "anchor" },
  { id: "draw-umbrella-short", title: "Umbrella", icon: "☂️", place: "Cypress Hills & Ozone Park", blurb: "For days like today.", added: "2026-12-29", group: "umbrella" },
  // twenty more, 3.6 to 9 miles (Dec 29): same two checks
  { id: "draw-camera", title: "Camera", icon: "📷", place: "Crown Heights, Brooklyn", blurb: "Say cheese at every corner.", added: "2026-12-29" },
  { id: "draw-shark", title: "Shark", icon: "🦈", place: "Bushwick & Ridgewood", blurb: "Keep moving. Sharks do.", added: "2026-12-29" },
  { id: "draw-bus", title: "City Bus", icon: "🚌", place: "Crown Heights, Brooklyn", blurb: "You might beat the real one.", added: "2026-12-29" },
  { id: "draw-lighthouse", title: "Lighthouse", icon: "🗼", place: "Gravesend & Midwood", blurb: "Lights on. Eight miles.", added: "2026-12-29" },
  { id: "draw-snail", title: "Snail", icon: "🐌", place: "Greenpoint & East Williamsburg", blurb: "No rush. It's a snail.", added: "2026-12-29" },
  { id: "draw-bottle", title: "The Bottle", icon: "🍾", place: "Crown Heights & Bed-Stuy", blurb: "Fill yours up before you go.", added: "2026-12-29" },
  { id: "draw-trophy", title: "Trophy", icon: "🏆", place: "Crown Heights & East Flatbush", blurb: "Everybody who finishes wins.", added: "2026-12-29" },
  { id: "draw-tent", title: "The Tent", icon: "⛺", place: "Lower East Side & Chinatown", blurb: "Camping, downtown style.", added: "2026-12-29" },
  { id: "draw-wineglass", title: "Wine Glass", icon: "🍷", place: "East Flatbush & Crown Heights", blurb: "Goes well with cheese.", added: "2026-12-29" },
  { id: "draw-car", title: "The Car", icon: "🚗", place: "Flushing & Whitestone, Queens", blurb: "Leave yours at home.", added: "2026-12-29" },
  { id: "draw-castle", title: "Castle", icon: "🏰", place: "Crown Heights, Brooklyn", blurb: "Run around it like you own it.", added: "2026-12-29" },
  { id: "draw-boot", title: "The Boot", icon: "🥾", place: "Flatbush, Brooklyn", blurb: "These boots were made for running.", added: "2026-12-29" },
  { id: "draw-sock", title: "Lucky Sock", icon: "🧦", place: "Prospect Lefferts Gardens & Flatbush", blurb: "The one the dryer didn't eat.", added: "2026-12-29" },
  { id: "draw-mountains", title: "The Mountains", icon: "🏔️", place: "Williamsburg & Bedford", blurb: "All the peaks, none of the hills.", added: "2026-12-29" },
  { id: "draw-robot", title: "Robot", icon: "🤖", place: "Crown Heights, Brooklyn", blurb: "Beep. Boop. Eight miles.", added: "2026-12-29" },
  { id: "draw-tophat", title: "Top Hat", icon: "🎩", place: "Crown Heights, Brooklyn", blurb: "A classy four miles.", added: "2026-12-29" },
  { id: "draw-sunglasses", title: "Sunglasses", icon: "🕶️", place: "Crown Heights & Brownsville", blurb: "Too cool to stop at lights. Stop anyway.", added: "2026-12-29" },
  { id: "draw-clover", title: "Clover", icon: "☘️", place: "Greenpoint & Williamsburg", blurb: "Lucky you. Three leaves, no hurry.", added: "2026-12-29" },
  { id: "draw-peace", title: "Peace Sign", icon: "☮️", place: "Williamsburg, Brooklyn", blurb: "Peace, love, six miles.", added: "2026-12-29" },
  { id: "draw-pear", title: "The Pear", icon: "🍐", place: "Williamsburg & Bedford", blurb: "Runs great in pairs.", added: "2026-12-29" },
  // Chicago (Dec 29)
  { id: "draw-chicago-heart", title: "Chicago Heart", icon: "❤️", place: "Lakeview & Lincoln Park, Chicago", blurb: "Home is where the lake is.", added: "2026-12-29", group: "heart" },
  { id: "draw-chicago-guitar", title: "Guitar", icon: "🎸", place: "Gold Coast to the Loop, Chicago", blurb: "Play the blues, all the way downtown.", added: "2026-12-29", group: "guitar" },
  { id: "draw-chicago-sailboat", title: "Sailboat", icon: "⛵", place: "River North, Chicago", blurb: "The wind's on us.", added: "2026-12-29", group: "sailboat" },
  { id: "draw-chicago-bell", title: "The Bell", icon: "🔔", place: "West Loop & Little Italy, Chicago", blurb: "Saved by the bell. After 5.7 miles.", added: "2026-12-29", group: "bell" },
  { id: "draw-chicago-house", title: "Little House", icon: "🏠", place: "Wicker Park & West Town, Chicago", blurb: "A nice big yard, too.", added: "2026-12-29", group: "house" },
  { id: "draw-chicago-plane", title: "Airplane", icon: "✈️", place: "River North & West Loop, Chicago", blurb: "Faster than getting to O'Hare.", added: "2026-12-29", group: "plane" },
  { id: "draw-chicago-tree", title: "Pine Tree", icon: "🌲", place: "West Loop & Little Italy, Chicago", blurb: "Seven miles, no needles.", added: "2026-12-29", group: "tree" },
  { id: "draw-chicago-snowman", title: "Snowman", icon: "⛄", place: "River North & the Loop, Chicago", blurb: "He'll last longer here.", added: "2026-12-29", group: "snowman" },
  { id: "draw-chicago-cactus", title: "Cactus", icon: "🌵", place: "Gold Coast to the Loop, Chicago", blurb: "The only one in Chicago.", added: "2026-12-29", group: "cactus" },
  // San Francisco (Dec 29): the climb is from public elevation maps, and none has a street steeper than 16%
  { id: "draw-sf-bridge", title: "The Bridge", icon: "🌉", place: "Inner Richmond, San Francisco", blurb: "You know the one. About 360 ft of climbing.", added: "2026-12-29" },
  { id: "draw-sf-cablecar", title: "Cable Car", icon: "🚋", place: "Richmond District, San Francisco", blurb: "No ticket needed. About 360 ft of climbing.", added: "2026-12-29" },
  { id: "draw-sf-heart", title: "San Francisco Heart", icon: "❤️", place: "SoMa & the Embarcadero, San Francisco", blurb: "Leave yours here. About 190 ft of climbing.", added: "2026-12-29", group: "heart" },
  { id: "draw-sf-martini", title: "Martini", icon: "🍸", place: "SoMa, Hayes Valley & the Mission, San Francisco", blurb: "Almost flat. A rare thing here.", added: "2026-12-29", group: "martini" },
  { id: "draw-sf-fish", title: "The Fish", icon: "🐟", place: "SoMa & South Beach, San Francisco", blurb: "Fresh from the bay. About 160 ft of climbing.", added: "2026-12-29", group: "fish" },
  { id: "draw-sf-dog", title: "Good Dog", icon: "🐕", place: "Sunset District, San Francisco", blurb: "Hills for good dogs: about 640 ft.", added: "2026-12-29", group: "dog" },
  { id: "draw-sf-tree", title: "Pine Tree", icon: "🌲", place: "Nob Hill to the Mission, San Francisco", blurb: "Shorter than a redwood. About 320 ft of climbing.", added: "2026-12-29", group: "tree" },
  { id: "draw-sf-house", title: "Little House", icon: "🏠", place: "The Mission & the Castro, San Francisco", blurb: "Real estate you can afford. About 520 ft of climbing.", added: "2026-12-29", group: "house" },
  { id: "draw-sf-cactus", title: "Cactus", icon: "🌵", place: "Sunset District, San Francisco", blurb: "Likes the fog. About 570 ft of climbing.", added: "2026-12-29", group: "cactus" },
  // Washington DC (Dec 29)
  { id: "draw-dc-capitol", title: "The Capitol", icon: "🏛️", place: "Capitol Hill, Washington DC", blurb: "Drawn right where it stands.", added: "2026-12-29" },
  { id: "draw-dc-heart", title: "DC Heart", icon: "❤️", place: "Brightwood Park, Washington DC", blurb: "Everyone can vote for this one.", added: "2026-12-29", group: "heart" },
  { id: "draw-dc-dog", title: "Good Dog", icon: "🐕", place: "Logan Circle & Edgewood, Washington DC", blurb: "Want a friend in Washington? Get a dog.", added: "2026-12-29", group: "dog" },
  { id: "draw-dc-plane", title: "Airplane", icon: "✈️", place: "Capitol Hill, Washington DC", blurb: "Flat all the way. Cleared for takeoff.", added: "2026-12-29", group: "plane" },
  { id: "draw-dc-key", title: "The Key", icon: "🗝️", place: "Downtown & NoMa, Washington DC", blurb: "The key to the city.", added: "2026-12-29", group: "key" },
  { id: "draw-dc-guitar", title: "Guitar", icon: "🎸", place: "Downtown & NoMa, Washington DC", blurb: "Six strings, almost seven miles.", added: "2026-12-29", group: "guitar" },
  { id: "draw-dc-house", title: "Little House", icon: "🏠", place: "NoMa & H Street, Washington DC", blurb: "Not the white one.", added: "2026-12-29", group: "house" },
  { id: "draw-dc-sailboat", title: "Sailboat", icon: "⛵", place: "Dupont Circle & Foggy Bottom, Washington DC", blurb: "Smooth sailing past the circle.", added: "2026-12-29", group: "sailboat" },
  { id: "draw-dc-mug", title: "Coffee Mug", icon: "☕", place: "NoMa & H Street, Washington DC", blurb: "Run first. Coffee after.", added: "2026-12-29", group: "mug" },
  { id: "draw-dc-cat", title: "The Cat", icon: "🐈", place: "Capitol Hill & NoMa, Washington DC", blurb: "Sits wherever it wants.", added: "2026-12-29", group: "cat" },
  // Chicago, one more
  { id: "draw-chicago-martini", title: "Martini", icon: "🍸", place: "Little Italy, Chicago", blurb: "Shaken, not stirred. Five miles.", added: "2026-12-29", group: "martini" },
  // San Francisco, one more
  { id: "draw-sf-key", title: "The Key", icon: "🗝️", place: "The Mission to Haight-Ashbury, San Francisco", blurb: "Opens the whole city. About 580 ft of climbing.", added: "2026-12-29", group: "key" },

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
