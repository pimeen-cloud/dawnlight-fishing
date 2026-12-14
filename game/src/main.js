// main.js — input, the cast → bite → reel state machine, shop actions,
// the day clock, and deterministic ?shot= staging for screenshots.
import { W, H, WATER_Y, newGame, phaseOf, tensionLimit, sellBonus, creelValue, currentBait, updateSchool, addRipple, addSplash, say } from "./world.js";
import { SPOTS, BAITS, GEAR, SPECIES, pickSpecies, rollWeight, fishValue } from "./species.js";
import { render, shopRows } from "./render.js";
import { ensureAudio, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const status = document.getElementById("status");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");
const game = newGame(Number(params.get("seed")) || 11);
window.__dawnlight = game;

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener("resize", fitCanvas);
fitCanvas();

function toGameCoords(event) {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  return {
    x: (event.clientX - (innerWidth - W * scale) / 2) / scale,
    y: (event.clientY - (innerHeight - H * scale) / 2) / scale,
  };
}

// ---------- casting ----------
function castLandingX(power) {
  return 380 + (power / 100) * 820;
}

function startCharge() {
  game.mode = "charging";
  game.power = 0;
  game.powerDir = 1;
}

function releaseCast() {
  const landX = castLandingX(game.power);
  game.castCount++;
  game.bobber = { x: 348, y: 252, fromX: 348, fromY: 252, landX, t: 0, dur: 0.62 + game.power / 260 };
  game.mode = "flying";
  sfx.cast();
  status.textContent = "Cast away.";
}

function landBobber() {
  const spot = SPOTS[game.spot];
  const offBy = Math.abs(game.bobber.landX - spot.x);
  game.bobber.x = game.bobber.landX;
  game.bobber.y = WATER_Y + 2;
  game.castQuality = offBy < 60 ? 1.5 : offBy < 150 ? 1.1 : 0.7;
  addSplash(game, game.bobber.x, 12);
  sfx.plop();
  const wait = (2.4 + game.rand() * 4.2) / (currentBait(game).biteSpeed * game.castQuality);
  game.biteTimer = wait;
  game.nibbleTimer = 0.8 + game.rand() * 1.4;
  game.mode = "waiting";
  say(game, offBy < 60 ? `Perfect cast into ${spot.name}!` : offBy < 150 ? "Good cast. Now we wait…" : "Off the spot — bites will be slow.", 2.2);
}

function startBite() {
  game.mode = "bite";
  game.biteWindow = 0.9;
  addSplash(game, game.bobber.x, 10);
  sfx.bite();
  status.textContent = "A bite! Hook it now.";
}

function hookFish() {
  const species = pickSpecies(game.spot, currentBait(game), phaseOf(game), game.rand);
  const kg = rollWeight(species, game.rand);
  game.hooked = {
    species, kg,
    x: game.bobber.x,
    startX: game.bobber.x,
    y: WATER_Y + 90 + species.depth[0] * 120,
    progress: 16,
    tension: 24,
    surge: 0,
    surgeTimer: 1.7 + game.rand() * 1.4,
  };
  game.mode = "reeling";
  addSplash(game, game.bobber.x, 22);
  sfx.hook();
  say(game, `Fish on! A ${species.name} — hold to reel, ease off on the surge.`, 2.8);
  status.textContent = `Hooked a ${species.name}.`;
}

function missBite(reason) {
  game.escaped++;
  game.bobber = null;
  game.mode = "aim";
  say(game, reason, 2.4);
}

function landCatch() {
  const h = game.hooked;
  const value = fishValue(h.species, h.kg, sellBonus(game));
  const entry = { species: h.species, kg: h.kg, value };
  game.log.push(entry);
  game.lastCatch = entry;
  game.hooked = null;
  game.bobber = null;
  game.mode = "caught";
  addSplash(game, 360, 26);
  sfx.caught();
  status.textContent = `Caught a ${h.species.name}, ${h.kg.toFixed(2)} kilograms, worth ${value} coins. ${game.log.length} caught today.`;
}

function snapLine() {
  game.escaped++;
  game.hooked = null;
  game.bobber = null;
  game.mode = "aim";
  sfx.snap();
  say(game, "SNAP! The line gave out — release during the surge.", 3);
  status.textContent = "The line snapped.";
}

// ---------- shop ----------
function shopAction(row) {
  if (row.kind === "sell") {
    const total = creelValue(game);
    if (total <= 0) { sfx.denied(); return; }
    game.coins += total;
    game.soldTotal += total;
    game.log = [];
    sfx.coin();
    say(game, `Sold the creel for ${total} coins.`, 2.4);
    return;
  }
  const item = row.kind === "bait" ? BAITS[row.index] : GEAR.find((g) => g.id === row.id);
  const owned = row.kind === "gear" ? game.ownedGear.has(row.id) : game.baitIndex >= row.index;
  if (owned) {
    if (row.kind === "bait") game.baitIndex = row.index;
    return;
  }
  if (game.coins < item.price) { sfx.denied(); say(game, `Not enough coins for ${item.name}.`, 2); return; }
  game.coins -= item.price;
  if (row.kind === "bait") game.baitIndex = row.index;
  else {
    game.ownedGear.add(row.id);
    if (row.id === "lantern") { game.dayLeft += 45; game.dayLength += 45; }
  }
  sfx.coin();
  say(game, `${item.name} is yours.`, 2.2);
}

function toggleShop() {
  if (game.mode === "shop") game.mode = game._beforeShop ?? "aim";
  else if (["aim", "caught"].includes(game.mode)) {
    game._beforeShop = game.mode;
    game.mode = "shop";
  }
}

// ---------- input ----------
function press(x, y) {
  ensureAudio();
  game.holding = true;
  if (game.mode === "title") { game.mode = "aim"; say(game, "Dawn. Pick a spot and cast!", 2.6); return; }
  if (game.mode === "dayend") { resetDay(); return; }
  if (game.mode === "shop") {
    const row = shopRows(game).find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (row) shopAction(row);
    return;
  }
  if (x >= 1092 && x <= 1262 && y >= 16 && y <= 62 && ["aim", "caught"].includes(game.mode)) { toggleShop(); return; }
  if (game.mode === "aim") {
    // Clicking a buoy sign picks that spot; clicking water starts the cast.
    const sign = SPOTS.findIndex((s) => Math.abs(x - s.x) < 66 && y > WATER_Y - 74 && y < WATER_Y + 16);
    if (sign >= 0 && Math.abs(x - SPOTS[game.spot].x) >= 66) {
      game.spot = sign;
      game.aimX = SPOTS[sign].x;
      say(game, `${SPOTS[sign].name} — ${SPOTS[sign].blurb}`, 2.6);
      return;
    }
    startCharge();
  } else if (game.mode === "waiting") {
    missBite("Too soon — you scared it off. Cast again.");
  } else if (game.mode === "bite") {
    hookFish();
  } else if (game.mode === "caught") {
    game.mode = game.dayLeft <= 0 ? "dayend" : "aim";
  }
}

function release() {
  game.holding = false;
  if (game.mode === "charging") releaseCast();
}

canvas.addEventListener("pointerdown", (e) => { const p = toGameCoords(e); press(p.x, p.y); });
addEventListener("pointerup", release);
canvas.addEventListener("pointermove", (e) => {
  const p = toGameCoords(e);
  if (game.mode === "aim") {
    game.aimX = Math.max(380, Math.min(1200, p.x));
    let nearest = 0;
    SPOTS.forEach((s, i) => { if (Math.abs(s.x - p.x) < Math.abs(SPOTS[nearest].x - p.x)) nearest = i; });
    game.spot = nearest;
  }
});

addEventListener("keydown", (e) => {
  if (e.repeat) return;
  ensureAudio();
  if (e.code === "Tab") { e.preventDefault(); toggleShop(); return; }
  if (e.code === "Escape" && game.mode === "shop") { toggleShop(); return; }
  if (["Digit1", "Digit2", "Digit3"].includes(e.code) && game.mode === "aim") {
    game.spot = Number(e.code.slice(-1)) - 1;
    game.aimX = SPOTS[game.spot].x;
    say(game, `${SPOTS[game.spot].name} — ${SPOTS[game.spot].blurb}`, 2.6);
    return;
  }
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    press(W / 2, H / 2);
  }
});
addEventListener("keyup", (e) => {
  if (e.code === "Space" || e.code === "Enter") release();
});

function resetDay() {
  const keep = { coins: game.coins, ownedGear: game.ownedGear, baitIndex: game.baitIndex };
  Object.assign(game, newGame(11 + Math.floor(Math.random() * 9999)), keep);
  game.mode = "aim";
  say(game, "A new dawn on Dawnlight Lake.", 2.6);
}

// ---------- per-frame update ----------
function update(dt) {
  game.time += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  updateSchool(game, dt);

  const clockRuns = ["aim", "charging", "flying", "waiting", "bite", "reeling"].includes(game.mode);
  if (clockRuns && !shotMode) {
    game.dayLeft -= dt;
    if (game.dayLeft <= 0) {
      game.dayLeft = 0;
      if (["aim", "waiting", "charging"].includes(game.mode)) {
        game.mode = "dayend";
        game.bobber = null;
        status.textContent = "Dusk. The day is over.";
        return;
      }
    }
  }

  if (game.mode === "charging") {
    game.power += game.powerDir * 88 * dt;
    if (game.power >= 100) { game.power = 100; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  } else if (game.mode === "flying") {
    const b = game.bobber;
    b.t += dt / b.dur;
    if (b.t >= 1) landBobber();
    else {
      b.x = b.fromX + (b.landX - b.fromX) * b.t;
      b.y = b.fromY + (WATER_Y + 2 - b.fromY) * b.t - Math.sin(b.t * Math.PI) * 150;
    }
  } else if (game.mode === "waiting") {
    game.biteTimer -= dt;
    game.nibbleTimer -= dt;
    if (game.nibbleTimer <= 0 && game.biteTimer > 0.7) {
      game.nibbleTimer = 0.9 + game.rand() * 1.6;
      addRipple(game, game.bobber.x + (game.rand() - 0.5) * 30);
      sfx.nibble();
    }
    if (game.biteTimer <= 0) startBite();
  } else if (game.mode === "bite") {
    game.biteWindow -= dt;
    if (game.biteWindow <= 0) missBite("It spat the hook. A heartbeat sooner next time.");
  } else if (game.mode === "reeling") {
    updateReeling(dt);
  }
}

function updateReeling(dt) {
  const h = game.hooked;
  const fight = h.species.fight * (0.75 + h.kg / 6);
  if (h.surge > 0) {
    h.surge -= dt;
    if (h.surge <= 0) h.surgeTimer = 1.5 + game.rand() * 1.6;
  } else {
    h.surgeTimer -= dt;
    if (h.surgeTimer <= 0) {
      h.surge = 0.85 + game.rand() * 0.55;
      addSplash(game, h.x, 8);
      sfx.splash();
    }
  }
  const reelRate = game.ownedGear.has("rod3") ? 15 : 12;
  if (game.holding) {
    h.progress += (reelRate / fight) * dt;
    h.tension += (h.surge > 0 ? 54 : 19) * fight * dt;
  } else {
    h.tension -= 36 * dt;
    h.progress -= (h.surge > 0 ? 5 : 1.4) * dt;
  }
  h.tension = Math.max(4, h.tension);
  h.progress = Math.max(3, Math.min(100, h.progress));
  // The fish is drawn toward the dock and up toward the surface as you win.
  const t = h.progress / 100;
  h.x = h.startX + (372 - h.startX) * t + Math.sin(game.time * 7) * (h.surge > 0 ? 13 : 5);
  h.y = WATER_Y + 118 - t * 96 + Math.sin(game.time * 5.2) * 9;
  if (h.y < WATER_Y + 26 && game.rand() < dt * 6) addSplash(game, h.x, 7);
  if (h.tension >= tensionLimit(game)) snapLine();
  else if (h.progress >= 100) landCatch();
}

// ---------- screenshot staging (?shot=cover|cast|caught|shop) ----------
// Stages the real game state so screenshots show the actual game mid-play.
function stageShot(name) {
  const byId = (id) => SPECIES.find((s) => s.id === id);
  const entry = (id, kg) => ({ species: byId(id), kg, value: fishValue(byId(id), kg, 1) });
  game.dayLeft = game.dayLength * 0.82; // early morning light
  game.coins = 86;
  if (name === "cover") {
    game.log = [entry("sunperch", 0.62), entry("pebble", 1.84), entry("darter", 0.34), entry("ember", 1.12)];
    game.spot = 1;
    game.bobber = { x: 760, y: WATER_Y + 2 };
    game.hooked = { species: byId("ember"), kg: 1.42, x: 618, startX: 760, y: WATER_Y + 52, progress: 63, tension: 57, surge: 0, surgeTimer: 9 };
    game.mode = "reeling";
    addSplash(game, 618, 20);
    addRipple(game, 618, true);
  } else if (name === "cast") {
    game.log = [entry("sunperch", 0.58), entry("pebble", 1.46)];
    game.spot = 2;
    game.aimX = SPOTS[2].x;
    game.bobber = { x: 1036, y: WATER_Y + 2 };
    game.mode = "waiting";
    game.biteTimer = 999;
    addRipple(game, 1036, true);
    addRipple(game, 990);
    say(game, "Something big is circling the bobber…", 999);
  } else if (name === "caught") {
    game.log = [entry("sunperch", 0.62), entry("darter", 0.31), entry("pebble", 2.05), entry("mosscarp", 3.1), entry("gilded", 2.31)];
    game.lastCatch = game.log[game.log.length - 1];
    game.mode = "caught";
    addSplash(game, 360, 18);
  } else if (name === "shop") {
    game.log = [entry("sunperch", 0.62), entry("ember", 1.42), entry("pebble", 1.84), entry("darter", 0.34), entry("mosscarp", 3.42), entry("mooncat", 4.28)];
    game.coins = 132;
    game.soldTotal = 74;
    game.baitIndex = 1;
    game.ownedGear.add("rod2");
    game.dayLeft = game.dayLength * 0.3; // late afternoon
    game.mode = "shop";
  }
}
if (shotMode) stageShot(shotMode);

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const scale = Math.min(innerWidth / W, innerHeight / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#16202e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const dpr = canvas.width / innerWidth;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr,
    (innerWidth - W * scale) / 2 * dpr, (innerHeight - H * scale) / 2 * dpr);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
