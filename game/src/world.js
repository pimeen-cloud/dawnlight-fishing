// world.js — game state, the ambient fish school, and the day clock.
import { SPECIES, BAITS } from "./species.js";

export const W = 1280;
export const H = 720;
export const WATER_Y = 402;      // the surface line
export const LAKE_BOTTOM = 700;
export const ROD_TIP = { x: 342, y: 222 };
export const DAY_SECONDS = 210;  // one good day, dawn to dusk

// Small seeded RNG so screenshot staging (?shot=…) is deterministic.
export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newGame(seed = 7) {
  const rand = makeRng(seed);
  return {
    rand,
    mode: "title",            // title | aim | charging | flying | waiting | bite | reeling | caught | shop | dayend
    time: 0,
    dayLeft: DAY_SECONDS,
    dayLength: DAY_SECONDS,
    coins: 25,
    spot: 1,
    baitIndex: 0,
    ownedGear: new Set(),
    log: [],                  // { species, kg, value }
    soldTotal: 0,
    power: 0,
    powerDir: 1,
    aimX: 760,
    bobber: null,             // { x, y, vx, vy, landed }
    biteTimer: 0,
    biteWindow: 0,
    nibbleTimer: 0,
    hooked: null,             // { species, kg, x, y, progress, tension, surge, surgeTimer, calm }
    lastCatch: null,
    message: "",
    messageTimer: 0,
    ripples: [],
    splashes: [],
    bubbles: [],
    school: makeSchool(rand),
    holding: false,
    castCount: 0,
    escaped: 0,
  };
}

export function phaseOf(game) {
  const f = 1 - game.dayLeft / game.dayLength;
  if (f < 0.33) return "dawn";
  if (f < 0.72) return "midday";
  return "dusk";
}

export function clockLabel(game) {
  const f = 1 - game.dayLeft / game.dayLength;
  const mins = 5 * 60 + 40 + f * (19 * 60 + 20 - (5 * 60 + 40));
  const hh = Math.floor(mins / 60);
  const mm = Math.floor(mins % 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function tensionLimit(game) {
  if (game.ownedGear.has("rod3")) return 160;
  if (game.ownedGear.has("rod2")) return 125;
  return 100;
}

export function sellBonus(game) {
  return game.ownedGear.has("creel") ? 1.2 : 1;
}

export function creelValue(game) {
  return game.log.reduce((sum, c) => sum + c.value, 0);
}

export function currentBait(game) {
  return BAITS[game.baitIndex];
}

// Ambient fish drifting under the surface — the lake is visibly alive.
function makeSchool(rand) {
  const fish = [];
  for (let i = 0; i < 16; i++) {
    const species = SPECIES[Math.floor(rand() * SPECIES.length)];
    fish.push({
      species,
      x: 330 + rand() * 900,
      depth: species.depth[0] + rand() * (species.depth[1] - species.depth[0]),
      dir: rand() < 0.5 ? -1 : 1,
      speed: 14 + rand() * 26,
      size: 0.55 + rand() * 0.9,
      wobble: rand() * Math.PI * 2,
    });
  }
  return fish;
}

export function updateSchool(game, dt) {
  for (const f of game.school) {
    f.x += f.dir * f.speed * dt;
    f.wobble += dt * 3;
    if (f.x > 1260) f.dir = -1;
    if (f.x < 330) f.dir = 1;
  }
  // Ripples and bubbles fade on their own.
  for (const r of game.ripples) { r.r += dt * 46; r.alpha -= dt * 0.55; }
  game.ripples = game.ripples.filter((r) => r.alpha > 0);
  for (const s of game.splashes) { s.y += s.vy * dt; s.vy += 620 * dt; s.life -= dt; }
  game.splashes = game.splashes.filter((s) => s.life > 0);
  if (game.rand() < dt * 2.2) {
    game.bubbles.push({ x: 360 + game.rand() * 880, y: LAKE_BOTTOM - 10, r: 2 + game.rand() * 4, vy: 22 + game.rand() * 30 });
  }
  for (const b of game.bubbles) b.y -= b.vy * dt;
  game.bubbles = game.bubbles.filter((b) => b.y > WATER_Y + 14);
}

export function addRipple(game, x, big = false) {
  game.ripples.push({ x, y: WATER_Y + 4, r: big ? 16 : 7, alpha: 0.75 });
}

export function addSplash(game, x, count = 16) {
  for (let i = 0; i < count; i++) {
    game.splashes.push({
      x: x + (game.rand() - 0.5) * 36,
      y: WATER_Y,
      vy: -(120 + game.rand() * 240),
      life: 0.45 + game.rand() * 0.4,
      r: 1.6 + game.rand() * 2.6,
    });
  }
  addRipple(game, x, true);
}

export function say(game, text, seconds = 2.6) {
  game.message = text;
  game.messageTimer = seconds;
}
