// render.js — everything drawn: dawn-to-dusk sky, the lake above and below
// the surface, the angler on the dock, fish that look like their species,
// and the HUD, catch card, log and shop panels.
import { W, H, WATER_Y, LAKE_BOTTOM, ROD_TIP, phaseOf, clockLabel, tensionLimit, creelValue, currentBait } from "./world.js";
import { SPOTS, BAITS, GEAR } from "./species.js";

const INK = "#17303c";
const PAPER = "rgba(255,250,238,0.94)";

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  const p = (c) => c.startsWith("rgb")
    ? c.match(/\d+/g).map(Number)
    : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")})`;
}

// Sky palettes across the day: [top, horizon, sun, waterTop, waterDeep]
const SKIES = {
  dawn:   ["#3d5a8a", "#ffb37a", "#ffd9a0", "#2e7d8c", "#14424f"],
  midday: ["#4aa3d8", "#cfeef2", "#fff3c4", "#2f9db0", "#175263"],
  dusk:   ["#3a3568", "#ff8f6b", "#ffc38a", "#2b6b7d", "#102f42"],
};

function skyAt(game) {
  const f = 1 - game.dayLeft / game.dayLength;
  if (f < 0.33) { const t = f / 0.33; return SKIES.dawn.map((c, i) => mix(c, SKIES.midday[i], t * 0.85)); }
  if (f < 0.72) return SKIES.midday;
  const t = (f - 0.72) / 0.28;
  return SKIES.midday.map((c, i) => mix(c, SKIES.dusk[i], t));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save();
  ctx.shadowColor = "rgba(10,30,40,0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(23,48,60,0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = INK, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function render(ctx, game) {
  const sky = skyAt(game);
  drawSky(ctx, game, sky);
  drawFarShore(ctx, game);
  drawWater(ctx, game, sky);
  drawUnderwater(ctx, game);
  drawSchool(ctx, game);
  drawSpotMarkers(ctx, game);
  drawDockAndAngler(ctx, game);
  drawLineAndBobber(ctx, game);
  drawHookedFish(ctx, game);
  drawEffects(ctx, game);
  drawHud(ctx, game);
  if (game.mode === "title") drawTitle(ctx, game);
  if (game.mode === "caught" && game.lastCatch) drawCatchCard(ctx, game);
  if (game.mode === "shop") drawLogAndShop(ctx, game);
  if (game.mode === "dayend") drawDayEnd(ctx, game);
  if (game.mode === "charging") drawPowerMeter(ctx, game);
  if (game.mode === "reeling") drawReelMeters(ctx, game);
  if (game.messageTimer > 0 && game.mode !== "title") {
    const label = game.message;
    ctx.font = `800 30px "Trebuchet MS", sans-serif`;
    const w = ctx.measureText(label).width + 44;
    panel(ctx, W / 2 - w / 2, 84, w, 52, "rgba(23,48,60,0.88)");
    text(ctx, label, W / 2, 111, 30, "#fff7e6", "center", 800);
  }
  drawHintBar(ctx, game);
}

function drawSky(ctx, game, sky) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, sky[0]);
  g.addColorStop(1, sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y);
  // Sun travelling its arc; low and warm at both ends of the day.
  const f = 1 - game.dayLeft / game.dayLength;
  const sunX = lerp(240, 1080, f);
  const sunY = WATER_Y - 40 - Math.sin(f * Math.PI) * 230;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, "rgba(255,220,160,0.85)");
  glow.addColorStop(1, "rgba(255,220,160,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = sky[2];
  ctx.fill();
  // Slow clouds.
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + game.time * (6 + i * 2)) % (W + 260)) - 130;
    const cy = 52 + i * 34;
    for (const [dx, dy, r] of [[0, 0, 34], [38, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Birds, far off.
  ctx.strokeStyle = "rgba(30,50,70,0.7)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const bx = 820 + i * 64 + Math.sin(game.time * 0.7 + i) * 10;
    const by = 92 + i * 22 + Math.cos(game.time * 1.3 + i * 2) * 5;
    const flap = Math.sin(game.time * 6 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

function drawFarShore(ctx, game) {
  // Layered hills and a pine treeline across the far shore.
  ctx.fillStyle = "rgba(70,105,120,0.75)";
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER_Y - 96 - Math.sin(x * 0.006 + 2) * 42 - Math.sin(x * 0.017) * 14);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2c5a4a";
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, WATER_Y - 44 - Math.abs(Math.sin(x * 0.011 + 1)) * 34);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  // Pines.
  for (let i = 0; i < 46; i++) {
    const x = 18 + i * 28 + Math.sin(i * 12.9898) * 7;
    const base = WATER_Y - 6 - Math.abs(Math.sin(x * 0.011 + 1)) * 30;
    const hgt = 34 + ((i * 37) % 26);
    ctx.fillStyle = i % 3 ? "#1f4a3a" : "#27604a";
    ctx.beginPath();
    ctx.moveTo(x, base - hgt);
    ctx.lineTo(x - 11, base);
    ctx.lineTo(x + 11, base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWater(ctx, game, sky) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, sky[3]);
  g.addColorStop(0.35, mix(sky[3], sky[4], 0.55));
  g.addColorStop(1, sky[4]);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Sun glitter path.
  const f = 1 - game.dayLeft / game.dayLength;
  const sunX = lerp(240, 1080, f);
  ctx.fillStyle = "rgba(255,225,170,0.5)";
  for (let i = 0; i < 42; i++) {
    const y = WATER_Y + 8 + i * 6.4;
    const spread = 26 + i * 3.4;
    const x = sunX + Math.sin(i * 7.3 + game.time * 2.2) * spread;
    const w = 16 + ((i * 29) % 30);
    ctx.globalAlpha = 0.35 - i * 0.006;
    roundRect(ctx, x - w / 2, y, w, 3, 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Surface sparkle lines.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + Math.sin(game.time * 0.9 + i) * 18 + W) % W;
    const y = WATER_Y + 6 + (i % 5) * 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26 + (i % 4) * 12, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(0, WATER_Y - 1.5, W, 3);
}

function drawUnderwater(ctx, game) {
  // Light shafts.
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#fff3cf";
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(game.time * 0.4 + i) * 22;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 70, WATER_Y);
    ctx.lineTo(x + 150, LAKE_BOTTOM);
    ctx.lineTo(x + 30, LAKE_BOTTOM);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Lake bed, rocks, the sunken log, weeds and reeds.
  ctx.fillStyle = "#1d3d3a";
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 90) ctx.lineTo(x, LAKE_BOTTOM - Math.sin(x * 0.009) * 12);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#33524c";
  for (const [x, r] of [[430, 34], [620, 24], [905, 42], [1150, 30], [180, 26]]) {
    ctx.beginPath(); ctx.ellipse(x, LAKE_BOTTOM + 4, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Sunken log under the middle spot.
  ctx.save();
  ctx.translate(760, LAKE_BOTTOM - 26);
  ctx.rotate(-0.06);
  roundRect(ctx, -130, -17, 260, 34, 16);
  ctx.fillStyle = "#4c3a26";
  ctx.fill();
  ctx.fillStyle = "#634e33";
  roundRect(ctx, -130, -17, 260, 13, 7);
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(128, 0, 12, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#a9835a"; ctx.fill();
  ctx.beginPath(); ctx.ellipse(128, 0, 6, 9, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "#7d5f3c"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  // Weeds swaying.
  ctx.strokeStyle = "rgba(64,150,110,0.8)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let i = 0; i < 30; i++) {
    const x = 350 + i * 31 + Math.sin(i * 5.7) * 9;
    const hgt = 46 + ((i * 41) % 64);
    const sway = Math.sin(game.time * 1.4 + i * 1.3) * 10;
    ctx.beginPath();
    ctx.moveTo(x, LAKE_BOTTOM + 2);
    ctx.quadraticCurveTo(x + sway * 0.4, LAKE_BOTTOM - hgt * 0.6, x + sway, LAKE_BOTTOM - hgt);
    ctx.stroke();
  }
  // Reeds at the shallows, breaking the surface.
  for (let i = 0; i < 12; i++) {
    const x = 392 + i * 13 + Math.sin(i * 9.1) * 5;
    const top = WATER_Y - 58 - ((i * 23) % 44);
    const sway = Math.sin(game.time * 1.1 + i) * 4;
    ctx.strokeStyle = "#3e7d4e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 46);
    ctx.quadraticCurveTo(x + sway, (top + WATER_Y) / 2, x + sway * 1.6, top);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = "#6b4a2a";
      roundRect(ctx, x + sway * 1.6 - 4, top - 4, 8, 26, 4);
      ctx.fill();
    }
  }
  // Lily pads.
  for (const [x, r] of [[520, 26], [575, 19], [1120, 24], [1180, 17]]) {
    const y = WATER_Y + 5 + Math.sin(game.time * 1.6 + x) * 1.6;
    ctx.fillStyle = "#3f8f57";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.32, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#ffb7cd";
  ctx.beginPath(); ctx.arc(528, WATER_Y - 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff0f5";
  ctx.beginPath(); ctx.arc(528, WATER_Y - 5, 4.5, 0, Math.PI * 2); ctx.fill();
}

// One fish, drawn to look like its species: body, belly, fins, tail wag,
// and its pattern (stripes, spots, scales, whiskers, or a long eel body).
export function drawFish(ctx, x, y, length, dir, species, wag = 0, alpha = 1) {
  const eel = species.pattern === "eel";
  const L = length;
  const Hh = eel ? L * 0.16 : L * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const tailSwing = Math.sin(wag) * L * 0.09;
  // Tail fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.lineTo(-L * 0.62, -Hh * 0.62 + tailSwing);
  ctx.lineTo(-L * 0.56, tailSwing * 0.6);
  ctx.lineTo(-L * 0.62, Hh * 0.62 + tailSwing);
  ctx.closePath();
  ctx.fill();
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(0.62, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.28, -Hh * 0.58, -L * 0.18, -Hh * 0.52, -L * 0.42, -Hh * 0.14);
  ctx.lineTo(-L * 0.42, Hh * 0.14);
  ctx.bezierCurveTo(-L * 0.18, Hh * 0.52, L * 0.28, Hh * 0.58, L * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (species.pattern === "stripes") {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = alpha * 0.75;
    for (let i = 0; i < 4; i++) {
      const sx = L * (0.22 - i * 0.17);
      ctx.beginPath();
      ctx.ellipse(sx, 0, L * 0.045, Hh * 0.55, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "spots") {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = alpha * 0.8;
    for (let i = 0; i < 9; i++) {
      const sx = L * (0.3 - (i % 5) * 0.16);
      const sy = ((i * 37) % 10 - 5) / 10 * Hh * 0.7;
      ctx.beginPath(); ctx.arc(sx, sy, L * 0.035, 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === "scales") {
    ctx.strokeStyle = species.fin;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = Math.max(1.4, L * 0.014);
    for (let row = -1; row <= 1; row++) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(L * (0.3 - i * 0.13), row * Hh * 0.26, L * 0.075, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === "shine") {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(L * 0.05, -Hh * 0.16, L * 0.34, Hh * 0.14, -0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Dorsal and side fins.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.08, -Hh * 0.42);
  ctx.quadraticCurveTo(-L * 0.08, -Hh * 0.78, -L * 0.24, -Hh * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.ellipse(L * 0.12, Hh * 0.22, L * 0.13, Hh * 0.2, 0.7 + Math.sin(wag * 1.4) * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  // Gill curve, eye, mouth.
  ctx.strokeStyle = "rgba(20,40,50,0.35)";
  ctx.lineWidth = Math.max(1.6, L * 0.016);
  ctx.beginPath();
  ctx.arc(L * 0.3, 0, Hh * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(L * 0.36, -Hh * 0.14, Math.max(2.6, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14262e";
  ctx.beginPath(); ctx.arc(L * 0.375, -Hh * 0.14, Math.max(1.5, L * 0.026), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(20,40,50,0.55)";
  ctx.beginPath();
  ctx.arc(L * 0.47, Hh * 0.06, L * 0.045, 0.4, 2.2);
  ctx.stroke();
  if (species.pattern === "whiskers") {
    ctx.strokeStyle = species.belly;
    ctx.lineWidth = Math.max(1.6, L * 0.015);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.48, Hh * 0.1 * s);
      ctx.quadraticCurveTo(L * 0.66, Hh * 0.3 * s, L * 0.6, Hh * 0.62 * s + Math.sin(wag + s) * 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSchool(ctx, game) {
  for (const f of game.school) {
    const y = WATER_Y + 26 + f.depth * (LAKE_BOTTOM - WATER_Y - 70) + Math.sin(f.wobble) * 5;
    drawFish(ctx, f.x, y, 54 * f.size, f.dir, f.species, f.wobble * 2.4, 0.82);
  }
  for (const b of game.bubbles) {
    ctx.strokeStyle = "rgba(220,245,255,0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawSpotMarkers(ctx, game) {
  SPOTS.forEach((spot, i) => {
    const selected = game.spot === i;
    const bobY = WATER_Y + Math.sin(game.time * 2 + i * 2) * 2.5;
    if (selected) {
      ctx.strokeStyle = "rgba(255,214,120,0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(spot.x, WATER_Y + 8, 66 + Math.sin(game.time * 3) * 5, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Little wooden buoy sign.
    ctx.fillStyle = "#7a5636";
    roundRect(ctx, spot.x - 3, bobY - 30, 6, 34, 3);
    ctx.fill();
    panel(ctx, spot.x - 78, bobY - 66, 156, 38, selected ? "rgba(255,226,160,0.96)" : "rgba(255,250,238,0.88)");
    text(ctx, `${i + 1} · ${spot.name}`, spot.x, bobY - 47, 16, INK, "center", 800);
    ctx.fillStyle = selected ? "#e2574c" : "#b9c4c9";
    ctx.beginPath(); ctx.arc(spot.x, bobY + 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(spot.x, bobY + 2, 3.2, 0, Math.PI * 2); ctx.fill();
  });
}

function drawDockAndAngler(ctx, game) {
  // Dock planks and posts.
  ctx.fillStyle = "#6e4f30";
  ctx.fillRect(0, 372, 318, 16);
  ctx.fillStyle = "#86643e";
  for (let x = 4; x < 318; x += 44) ctx.fillRect(x, 372, 38, 7);
  ctx.fillStyle = "#543d24";
  for (const x of [36, 150, 286]) ctx.fillRect(x, 386, 16, 120);
  ctx.fillStyle = "rgba(20,50,60,0.35)";
  ctx.fillRect(0, 500, 318, 8);
  // Bucket and tackle box on the dock.
  ctx.fillStyle = "#c65b4e";
  ctx.beginPath();
  ctx.moveTo(96, 372); ctx.lineTo(104, 338); ctx.lineTo(140, 338); ctx.lineTo(148, 372);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8eef2";
  ctx.fillRect(102, 334, 40, 7);
  ctx.fillStyle = "#2e6f79";
  roundRect(ctx, 28, 344, 52, 28, 5); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  roundRect(ctx, 46, 336, 16, 10, 4); ctx.fill();

  // The angler: hat, jacket, boots, leaning into the cast or the fight.
  const lean = game.mode === "charging" ? -0.1 : game.mode === "reeling" ? -0.16 - (game.hooked?.tension ?? 0) / 900 : 0.03;
  ctx.save();
  ctx.translate(214, 372);
  ctx.rotate(lean);
  ctx.strokeStyle = "#33424f";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-14, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -52); ctx.lineTo(20, -4); ctx.stroke();
  ctx.fillStyle = "#24313c";
  roundRect(ctx, -26, -12, 26, 11, 4); ctx.fill();
  roundRect(ctx, 10, -12, 26, 11, 4); ctx.fill();
  // Jacket body.
  ctx.fillStyle = "#e08a3c";
  ctx.beginPath();
  ctx.moveTo(-19, -52);
  ctx.quadraticCurveTo(-24, -108, -8, -122);
  ctx.lineTo(16, -122);
  ctx.quadraticCurveTo(28, -104, 22, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c96f2a";
  ctx.fillRect(-2, -122, 5, 70);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = "#e08a3c";
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(12, -112); ctx.lineTo(38, -88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -106); ctx.lineTo(26, -76); ctx.stroke();
  ctx.fillStyle = "#f0c297";
  ctx.beginPath(); ctx.arc(39, -87, 7, 0, Math.PI * 2); ctx.fill();
  // Head and wide-brim hat.
  ctx.beginPath(); ctx.arc(4, -140, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a2c22";
  ctx.beginPath(); ctx.arc(11, -142, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#3a2c22";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(12, -132, 5, 0.3, 1.7); ctx.stroke();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.ellipse(4, -152, 30, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2, -158, 17, 11, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c65b4e";
  ctx.fillRect(-15, -156, 34, 5);
  ctx.restore();

  // Rod, bending with tension.
  const grip = { x: 252, y: 284 };
  const bend = game.mode === "reeling" ? Math.min(46, (game.hooked?.tension ?? 0) * 0.42)
    : game.mode === "charging" ? -26 - game.power * 0.35 : 8;
  const tip = { x: ROD_TIP.x, y: ROD_TIP.y + bend * 0.55 };
  ctx.strokeStyle = "#4a3520";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 14);
  ctx.quadraticCurveTo((grip.x + tip.x) / 2, (grip.y + tip.y) / 2 - 16 + bend * 0.4, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = "#2e6f79";
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d9e6ec";
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 8, 4, 0, Math.PI * 2); ctx.fill();
  game._rodTipNow = tip;
}

function lineTarget(game) {
  if (game.mode === "reeling" && game.hooked) return { x: game.hooked.x, y: game.hooked.y - 6 };
  if (game.bobber) return { x: game.bobber.x, y: game.bobber.y };
  return null;
}

function drawLineAndBobber(ctx, game) {
  const tip = game._rodTipNow ?? ROD_TIP;
  const target = lineTarget(game);
  if (game.mode === "aim" || game.mode === "charging" || game.mode === "title") {
    // Dangling lure under the rod tip, and the aim ring on the water.
    const sway = Math.sin(game.time * 2.2) * 5;
    ctx.strokeStyle = "rgba(240,248,255,0.9)";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x + sway, tip.y + 52); ctx.stroke();
    drawBobber(ctx, tip.x + sway, tip.y + 58);
    if (game.mode !== "title") {
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(game.aimX, WATER_Y + 8, 44, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return;
  }
  if (!target) return;
  const tension = game.mode === "reeling" ? game.hooked.tension / tensionLimit(game) : 0;
  const sag = game.mode === "flying" ? 26 : (1 - Math.min(1, tension)) * 54 + 4;
  ctx.strokeStyle = tension > 0.78 ? "#ff7a6b" : "rgba(240,248,255,0.92)";
  ctx.lineWidth = tension > 0.78 ? 2.6 : 1.9;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();
  if (game.bobber && game.mode !== "reeling") {
    const dip = game.mode === "bite" ? 13 : game.mode === "waiting" ? Math.sin(game.time * 3) * 2.4 : 0;
    drawBobber(ctx, game.bobber.x, game.bobber.y + dip);
    if (game.mode === "bite") {
      const bounce = Math.abs(Math.sin(game.time * 9)) * 10;
      ctx.fillStyle = "#e2574c";
      ctx.beginPath(); ctx.arc(game.bobber.x, game.bobber.y - 52 - bounce, 21, 0, Math.PI * 2); ctx.fill();
      text(ctx, "!", game.bobber.x, game.bobber.y - 51 - bounce, 30, "#fff", "center", 900);
    }
  }
}

function drawBobber(ctx, x, y) {
  ctx.fillStyle = "#e2574c";
  ctx.beginPath(); ctx.arc(x, y, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff7e6";
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = "rgba(23,48,60,0.5)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#e2574c";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 17); ctx.stroke();
}

function drawHookedFish(ctx, game) {
  if (game.mode !== "reeling" || !game.hooked) return;
  const h = game.hooked;
  const surging = h.surge > 0;
  if (surging) {
    ctx.strokeStyle = "rgba(255,122,107,0.9)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, 86, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFish(ctx, h.x, h.y, 118 + h.kg * 9, -1, h.species, game.time * (surging ? 17 : 10));
  // Hook and short leader at its mouth.
  ctx.strokeStyle = "#e8eef2";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(h.x - 58 - h.kg * 4, h.y - 4);
  ctx.quadraticCurveTo(h.x - 72 - h.kg * 4, h.y - 16, h.x - 64 - h.kg * 4, h.y - 26);
  ctx.stroke();
}

function drawEffects(ctx, game) {
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, r.alpha)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(235,250,255,0.92)";
  for (const s of game.splashes) {
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
}

function pill(ctx, x, y, w, label, value, accent = "#2e6f79") {
  panel(ctx, x, y, w, 46, "rgba(255,250,238,0.92)");
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(x + 24, y + 23, 13, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, x + 46, y + 15, 13.5, "#5a7280", "left", 800);
  text(ctx, value, x + 46, y + 34, 20, INK, "left", 800);
}

function drawHud(ctx, game) {
  const phase = phaseOf(game);
  const phaseName = { dawn: "Dawn", midday: "Midday", dusk: "Dusk" }[phase];
  pill(ctx, 18, 16, 196, `${phaseName} · day clock`, clockLabel(game), "#e08a3c");
  // Day progress sun-track.
  ctx.fillStyle = "rgba(23,48,60,0.18)";
  roundRect(ctx, 64, 68, 150, 7, 4); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  roundRect(ctx, 64, 68, 150 * (1 - game.dayLeft / game.dayLength), 7, 4); ctx.fill();
  pill(ctx, 228, 16, 150, "Coins", `${game.coins}`, "#c9962e");
  pill(ctx, 392, 16, 252, "Caught today", `${game.log.length} fish · ${creelValue(game)}c in creel`, "#2e7d8c");
  pill(ctx, 658, 16, 312, "Spot · bait", `${SPOTS[game.spot].name} · ${currentBait(game).name}`, "#3e7d4e");
  panel(ctx, 1092, 16, 170, 46, "rgba(23,48,60,0.88)");
  text(ctx, "LOG + SHOP  [Tab]", 1177, 39, 18, "#fff7e6", "center", 800);
}

const HINTS = {
  title: "Click or press Space to start the day",
  aim: "Mouse aims · 1/2/3 pick a spot · HOLD click or Space to charge the cast",
  charging: "Release to cast — land inside the golden ring for the sweet spot!",
  flying: "…",
  waiting: "Watch the bobber. Click the instant it dips under!",
  bite: "NOW! Click or press Space to set the hook!",
  reeling: "HOLD to reel · RELEASE when it SURGES or the line will snap!",
  caught: "Click or press Space to cast again · Tab for log + shop",
  shop: "Click to buy or sell · Tab or Esc to go back to the water",
  dayend: "Click or press Space for another day",
};

function drawHintBar(ctx, game) {
  const label = HINTS[game.mode] ?? "";
  ctx.font = `700 20px "Trebuchet MS", sans-serif`;
  const w = ctx.measureText(label).width + 48;
  panel(ctx, W / 2 - w / 2, H - 54, w, 42, "rgba(23,48,60,0.86)");
  text(ctx, label, W / 2, H - 33, 20, "#fff7e6", "center", 700);
}

function drawTitle(ctx, game) {
  panel(ctx, 356, 108, 568, 252);
  text(ctx, "DAWNLIGHT LAKE", W / 2, 162, 52, INK, "center", 900);
  text(ctx, "One good day of fishing", W / 2, 202, 25, "#2e6f79", "center", 800);
  const lines = [
    "Cast to three spots — reeds, sunken log, the deep hole.",
    "Hook the dip, then reel with feel: ease off on the surge.",
    "Sell the creel, buy bait and a better rod before dusk.",
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 244 + i * 30, 19.5, "#41565f", "center", 600));
  ctx.fillStyle = "#e2574c";
  roundRect(ctx, W / 2 - 148, 300, 296, 46, 23);
  ctx.fill();
  text(ctx, "START THE DAY  ·  SPACE", W / 2, 324, 20, "#fff", "center", 900);
}

function drawCatchCard(ctx, game) {
  const c = game.lastCatch;
  panel(ctx, 742, 128, 470, 300);
  text(ctx, `CAUGHT!  #${game.log.length} today`, 977, 166, 27, "#2e7d8c", "center", 900);
  drawFish(ctx, 977, 238, 250, 1, c.species, game.time * 7);
  text(ctx, c.species.name, 977, 316, 38, INK, "center", 900);
  text(ctx, `${c.kg.toFixed(2)} kg   ·   worth ${c.value} coins`, 977, 354, 24, "#41565f", "center", 800);
  text(ctx, `Creel now holds ${game.log.length} fish worth ${creelValue(game)} coins`, 977, 392, 19, "#7a8a91", "center", 700);
}

function drawPowerMeter(ctx, game) {
  const x = 356, y = 470, w = 568, h = 34;
  panel(ctx, x - 14, y - 44, w + 28, 96, "rgba(23,48,60,0.88)");
  text(ctx, "CAST POWER", W / 2, y - 22, 19, "#fff7e6", "center", 900);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  // Sweet-spot band for the chosen spot.
  const sweet = sweetBand(game);
  ctx.fillStyle = "rgba(242,193,78,0.85)";
  roundRect(ctx, x + w * sweet[0], y, w * (sweet[1] - sweet[0]), h, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#57b06a");
  grad.addColorStop(0.65, "#f2c14e");
  grad.addColorStop(1, "#e2574c");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(14, w * game.power / 100), h, 10); ctx.fill();
  text(ctx, `${Math.round(game.power)}%`, W / 2, y + h / 2 + 1, 21, "#17303c", "center", 900);
}

// Power band that lands the bobber right on the chosen spot.
export function sweetBand(game) {
  const spotX = SPOTS[game.spot].x;
  const centre = (spotX - 380) / 820; // matches castDistance in main.js
  return [Math.max(0, centre - 0.07), Math.min(1, centre + 0.07)];
}

function drawReelMeters(ctx, game) {
  const h = game.hooked;
  const limit = tensionLimit(game);
  const x = 356, w = 568;
  panel(ctx, x - 14, 76, w + 28, 104, "rgba(23,48,60,0.88)");
  text(ctx, h.surge > 0 ? `${h.species.name} is SURGING — let go!` : `Reeling in a ${h.species.name}…`,
    W / 2, 100, 22, h.surge > 0 ? "#ff9d8f" : "#fff7e6", "center", 900);
  // Distance-to-dock bar.
  text(ctx, "TO DOCK", x + 2, 128, 14, "#bcd3da", "left", 800);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, x + 86, 118, w - 86, 19, 9); ctx.fill();
  ctx.fillStyle = "#57b06a";
  roundRect(ctx, x + 86, 118, Math.max(12, (w - 86) * h.progress / 100), 19, 9); ctx.fill();
  // Tension bar with the snap zone marked.
  text(ctx, "TENSION", x + 2, 160, 14, "#bcd3da", "left", 800);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, x + 86, 150, w - 86, 19, 9); ctx.fill();
  ctx.fillStyle = "rgba(226,87,76,0.55)";
  roundRect(ctx, x + 86 + (w - 86) * 0.8, 150, (w - 86) * 0.2, 19, 9); ctx.fill();
  const tFrac = Math.min(1, h.tension / limit);
  ctx.fillStyle = tFrac > 0.8 ? "#e2574c" : tFrac > 0.55 ? "#f2c14e" : "#57b06a";
  roundRect(ctx, x + 86, 150, Math.max(12, (w - 86) * tFrac), 19, 9); ctx.fill();
  text(ctx, `${Math.round(h.tension)} / ${limit}`, x + w - 4, 160, 16, "#fff7e6", "right", 800);
}

// Clickable rows of the shop, shared with main.js input handling.
export function shopRows(game) {
  const rows = [];
  let y = 242;
  BAITS.forEach((bait, i) => {
    if (i === 0) return;
    rows.push({ kind: "bait", index: i, x: 690, y, w: 470, h: 47 });
    y += 54;
  });
  GEAR.forEach((gear) => {
    rows.push({ kind: "gear", id: gear.id, x: 690, y, w: 470, h: 47 });
    y += 54;
  });
  rows.push({ kind: "sell", x: 690, y: y + 2, w: 470, h: 52 });
  return rows;
}

function drawLogAndShop(ctx, game) {
  ctx.fillStyle = "rgba(14,32,42,0.45)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 96, 84, 1088, 560);
  text(ctx, "THE DAY'S LOG", 140, 128, 30, INK, "left", 900);
  text(ctx, "LAKESIDE SHOP", 690, 128, 30, INK, "left", 900);
  text(ctx, `${game.coins} coins in pocket`, 1160, 128, 21, "#c9962e", "right", 900);
  ctx.strokeStyle = "rgba(23,48,60,0.2)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(140, 152); ctx.lineTo(1140, 152); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(656, 168); ctx.lineTo(656, 612); ctx.stroke();

  // Log column: every catch counted, with the day's worth at the foot.
  if (game.log.length === 0) {
    text(ctx, "Nothing in the creel yet.", 140, 196, 20, "#7a8a91", "left", 700);
    text(ctx, "The lake is waiting…", 140, 226, 20, "#7a8a91", "left", 700);
  }
  const shown = game.log.slice(-9);
  shown.forEach((c, i) => {
    const y = 188 + i * 40;
    drawFish(ctx, 196, y, 74, 1, c.species, 1.2);
    text(ctx, `${game.log.length - shown.length + i + 1}. ${c.species.name}`, 252, y, 20, INK, "left", 800);
    text(ctx, `${c.kg.toFixed(2)} kg`, 470, y, 19, "#5a7280", "right", 700);
    text(ctx, `${c.value}c`, 620, y, 20, "#c9962e", "right", 900);
  });
  const worth = creelValue(game) + game.soldTotal;
  panel(ctx, 132, 548, 492, 72, "rgba(46,125,140,0.14)");
  text(ctx, `Caught ${game.log.length} fish · creel worth ${creelValue(game)}c`, 378, 572, 20, INK, "center", 800);
  text(ctx, `THE DAY SO FAR IS WORTH ${worth} COINS`, 378, 600, 21, "#2e7d8c", "center", 900);

  // Shop column.
  text(ctx, `Bait now: ${currentBait(game).name}`, 690, 182, 19, "#41565f", "left", 800);
  text(ctx, "Better bait, better rod, better day.", 690, 210, 17, "#7a8a91", "left", 600);
  for (const row of shopRows(game)) {
    if (row.kind === "sell") {
      const can = creelValue(game) > 0;
      ctx.fillStyle = can ? "#2e7d8c" : "#9db4ba";
      roundRect(ctx, row.x, row.y, row.w, row.h, 14);
      ctx.fill();
      text(ctx, can ? `SELL THE CREEL  ·  +${creelValue(game)} coins` : "SELL THE CREEL  ·  (empty)",
        row.x + row.w / 2, row.y + row.h / 2, 21, "#fff", "center", 900);
      continue;
    }
    const item = row.kind === "bait" ? BAITS[row.index] : GEAR.find((g) => g.id === row.id);
    const owned = row.kind === "gear" ? game.ownedGear.has(row.id) : game.baitIndex >= row.index;
    const afford = game.coins >= item.price;
    panel(ctx, row.x, row.y, row.w, row.h, owned ? "rgba(87,176,106,0.18)" : "rgba(255,255,255,0.75)");
    text(ctx, item.name, row.x + 18, row.y + 17, 20, INK, "left", 900);
    text(ctx, item.blurb, row.x + 18, row.y + 38, 15.5, "#5a7280", "left", 600);
    text(ctx, owned ? (row.kind === "bait" ? "IN USE" : "OWNED") : `${item.price}c`,
      row.x + row.w - 18, row.y + 26, 20, owned ? "#3e7d4e" : afford ? "#c9962e" : "#c0392b", "right", 900);
  }
}

function drawDayEnd(ctx, game) {
  ctx.fillStyle = "rgba(14,32,42,0.5)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 120, 600, 430);
  text(ctx, "DUSK ON DAWNLIGHT LAKE", W / 2, 176, 34, INK, "center", 900);
  const best = game.log.reduce((a, c) => (c.value > (a?.value ?? -1) ? c : a), null);
  if (best) {
    drawFish(ctx, W / 2, 258, 240, 1, best.species, game.time * 6);
    text(ctx, `Best of the day: ${best.species.name}, ${best.kg.toFixed(2)} kg (${best.value}c)`,
      W / 2, 330, 21, "#41565f", "center", 800);
  } else {
    text(ctx, "The fish kept their secrets today.", W / 2, 268, 23, "#41565f", "center", 800);
  }
  const worth = creelValue(game) + game.soldTotal;
  text(ctx, `${game.log.length} fish caught · ${game.castCount} casts · ${game.escaped} got away`,
    W / 2, 376, 21, INK, "center", 800);
  text(ctx, `THE DAY WAS WORTH ${worth} COINS`, W / 2, 420, 30, "#2e7d8c", "center", 900);
  text(ctx, `Coins in pocket: ${game.coins} (creel still holds ${creelValue(game)}c)`,
    W / 2, 458, 19, "#7a8a91", "center", 700);
  ctx.fillStyle = "#e2574c";
  roundRect(ctx, W / 2 - 148, 484, 296, 46, 23);
  ctx.fill();
  text(ctx, "FISH ANOTHER DAY  ·  SPACE", W / 2, 508, 19, "#fff", "center", 900);
}
