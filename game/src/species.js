// species.js — the lake's fish, the three fishing spots, baits and shop gear.
// Every name here is invented for Dawnlight Lake; weights are kilograms, values are coins.

export const SPECIES = [
  { id: "sunperch",  name: "Sunperch",    body: "#f2a541", belly: "#ffe3ae", fin: "#d96f32", pattern: "stripes", minKg: 0.2, maxKg: 0.9,  coinsPerKg: 14, fight: 0.55, depth: [0.15, 0.45] },
  { id: "darter",    name: "Silver Darter", body: "#b9d6e2", belly: "#f4fbff", fin: "#6fa8bd", pattern: "shine",   minKg: 0.1, maxKg: 0.5,  coinsPerKg: 22, fight: 0.7,  depth: [0.1, 0.35] },
  { id: "pebble",    name: "Pebble Bass", body: "#7d9b6a", belly: "#e6ecc9", fin: "#4e6b43", pattern: "spots",   minKg: 0.6, maxKg: 2.4,  coinsPerKg: 18, fight: 0.9,  depth: [0.3, 0.65] },
  { id: "mosscarp",  name: "Moss Carp",   body: "#8a7a4a", belly: "#e8dcb0", fin: "#5f522e", pattern: "scales",  minKg: 1.2, maxKg: 4.5,  coinsPerKg: 11, fight: 0.8,  depth: [0.55, 0.9] },
  { id: "ember",     name: "Ember Trout", body: "#c65b4e", belly: "#ffd9c4", fin: "#8e352c", pattern: "spots",   minKg: 0.5, maxKg: 1.8,  coinsPerKg: 34, fight: 1.15, depth: [0.25, 0.55] },
  { id: "mist",      name: "Mist Eel",    body: "#5d7d8c", belly: "#cfe0e4", fin: "#3c5563", pattern: "eel",     minKg: 0.8, maxKg: 3.2,  coinsPerKg: 26, fight: 1.05, depth: [0.6, 0.95] },
  { id: "mooncat",   name: "Moon Catfish", body: "#4a5578", belly: "#c9cfe8", fin: "#2e3757", pattern: "whiskers", minKg: 2.0, maxKg: 7.0, coinsPerKg: 20, fight: 1.3,  depth: [0.65, 0.98] },
  { id: "gilded",    name: "Gilded Carp", body: "#e8b93c", belly: "#fff0b8", fin: "#b97f1e", pattern: "scales",  minKg: 1.0, maxKg: 3.6,  coinsPerKg: 85, fight: 1.25, depth: [0.4, 0.8] },
];

// Spots matter: each favours different fish, and the light changes what bites.
export const SPOTS = [
  { id: "reeds", name: "Reed Shallows", x: 470, blurb: "Warm and weedy — perch and darters.", weights: { sunperch: 5, darter: 4, pebble: 2, mosscarp: 1, ember: 0.4, mist: 0.2, mooncat: 0.1, gilded: 0.25 } },
  { id: "log",   name: "Sunken Log",    x: 760, blurb: "Old timber, patient bass.",          weights: { sunperch: 2, darter: 1.5, pebble: 5, mosscarp: 2, ember: 2.2, mist: 1.2, mooncat: 0.5, gilded: 0.4 } },
  { id: "deep",  name: "The Deep Hole", x: 1040, blurb: "Cold, dark, and worth it.",         weights: { sunperch: 0.6, darter: 0.6, pebble: 1.6, mosscarp: 3.4, ember: 1.6, mist: 3, mooncat: 2.6, gilded: 0.7 } },
];

export const BAITS = [
  { id: "worm", name: "Garden Worm", price: 0,  biteSpeed: 1,    rareBoost: 1,   blurb: "Free, honest, a little slow." },
  { id: "corn", name: "Sweet Corn",  price: 18, biteSpeed: 1.45, rareBoost: 1.25, blurb: "Bites come sooner." },
  { id: "glow", name: "Glow Grub",   price: 45, biteSpeed: 1.8,  rareBoost: 2.1,  blurb: "Rare fish notice it first." },
];

export const GEAR = [
  { id: "rod2", name: "Willow Rod",   price: 60,  blurb: "Line holds 25% more tension." },
  { id: "rod3", name: "Carbon Rod",   price: 150, blurb: "Line holds 60% more, reels faster." },
  { id: "creel", name: "Woven Creel", price: 40,  blurb: "Fish sell for 20% more." },
  { id: "lantern", name: "Dusk Lantern", price: 80, blurb: "The day lasts 45 seconds longer." },
];

// Pick a species for a spot, nudged by bait and by the time of day.
export function pickSpecies(spot, bait, phase, rand) {
  const table = SPOTS[spot].weights;
  let total = 0;
  const rows = SPECIES.map((s) => {
    let w = table[s.id] ?? 0.1;
    if (s.coinsPerKg >= 26) w *= bait.rareBoost;
    if (phase === "dusk" && (s.id === "mooncat" || s.id === "mist")) w *= 2.2;
    if (phase === "dawn" && (s.id === "ember" || s.id === "darter")) w *= 1.7;
    total += w;
    return { s, w };
  });
  let roll = rand() * total;
  for (const row of rows) { roll -= row.w; if (roll <= 0) return row.s; }
  return rows[rows.length - 1].s;
}

export function rollWeight(species, rand) {
  const t = Math.pow(rand(), 1.6); // small fish are common, giants are news
  return species.minKg + t * (species.maxKg - species.minKg);
}

export function fishValue(species, kg, sellBonus) {
  return Math.max(1, Math.round(kg * species.coinsPerKg * sellBonus));
}
