// render.js — the whole look of Marmalade Reef: a sunset sky over the lagoon,
// a pseudo-3D road with rumble strips and a sandy shortcut causeway, vector
// karts distinct by colour, and a HUD that always shows place, lap, item,
// minimap and standings at a glance.

import { RACE, PALETTE, ITEMS, CONTROLS_TEXT } from "./config.js";
import { clamp, lerp } from "./random.js";
import { segmentAt } from "./track.js";

const W = 1280;
const H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function drawSky(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, "#7b5ea7");
  grad.addColorStop(0.72, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Low sun with a halo, drifting slowly against the steering.
  const sunX = W * 0.72 - state.skyOffset * 0.4;
  const sunY = H * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 230);
  halo.addColorStop(0, "rgba(255,233,168,0.95)");
  halo.addColorStop(0.25, "rgba(255,179,107,0.55)");
  halo.addColorStop(1, "rgba(255,179,107,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  // Clouds as soft stacked ellipses, two parallax layers.
  ctx.fillStyle = "rgba(255,214,224,0.75)";
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - state.skyOffset * (0.25 + i * 0.05)) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 54 + (i % 3) * 52;
    for (const [dx, dy, rx] of [[0, 0, 74], [52, 8, 52], [-56, 10, 48], [8, -18, 46]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, rx, rx * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant islands and the lagoon band the causeway crosses.
  ctx.fillStyle = "#3d5a80";
  for (const [ix, iw, ih] of [[60, 300, 54], [420, 210, 38], [900, 340, 62]]) {
    const x = ix - state.skyOffset * 0.12;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.505);
    ctx.quadraticCurveTo(x + iw / 2, H * 0.505 - ih, x + iw, H * 0.505);
    ctx.closePath();
    ctx.fill();
  }
  const sea = ctx.createLinearGradient(0, H * 0.49, 0, H * 0.56);
  sea.addColorStop(0, PALETTE.seaLight);
  sea.addColorStop(1, PALETTE.sea);
  ctx.fillStyle = sea;
  ctx.fillRect(0, H * 0.495, W, H * 0.065);
  ctx.strokeStyle = "rgba(255,240,200,0.5)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = H * 0.50 + (i % 4) * 9;
    const x = ((i * 173 - state.skyOffset * 0.8 - state.time * 14) % (W + 120) + W + 120) % (W + 120) - 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34 + (i % 4) * 12, y);
    ctx.stroke();
  }
}

function project(point, cameraX, cameraY, cameraZ) {
  const dz = Math.max(1, point.world.z - cameraZ);
  const scale = RACE.cameraDepth / dz;
  point.camera = { x: point.world.x - cameraX, y: point.world.y - cameraY, z: dz };
  point.screen = {
    scale,
    x: Math.round(W / 2 + scale * point.camera.x * W / 2),
    y: Math.round(H / 2 - scale * point.camera.y * H / 2),
    w: Math.round(scale * RACE.roadHalfWidth * W / 2),
  };
}

function drawSegment(ctx, seg, colourSet) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const r1 = p1.w / 7;
  const r2 = p2.w / 7;
  // Ground: alternating sand and grass so speed reads in your peripheral vision.
  ctx.fillStyle = colourSet.ground;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // The Tidepool Cut causeway: a pale sandy strip inside the hairpin.
  if (seg.shortcut) {
    polygon(ctx,
      p1.x - p1.w - r1 * 2.6, p1.y, p1.x - p1.w - r1 * 0.4, p1.y,
      p2.x - p2.w - r2 * 0.4, p2.y, p2.x - p2.w - r2 * 2.6, p2.y, "#ffe3a3");
    polygon(ctx,
      p1.x - p1.w - r1 * 1.7, p1.y, p1.x - p1.w - r1 * 1.35, p1.y,
      p2.x - p2.w - r2 * 1.35, p2.y, p2.x - p2.w - r2 * 1.7, p2.y, "#35b6c9");
  }
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, colourSet.rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, colourSet.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, colourSet.road);
  if (colourSet.lane) {
    const lw1 = p1.w / 42;
    const lw2 = p2.w / 42;
    for (const laneX of [-0.36, 0.36]) {
      polygon(ctx,
        p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
        p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, colourSet.lane);
    }
  }
  if (seg.index % trackFinishStride === 0 && seg.index < 4) drawCheckerLine(ctx, p1, p2);
}

const trackFinishStride = 1;

function drawCheckerLine(ctx, p1, p2) {
  const squares = 10;
  for (let i = 0; i < squares; i++) {
    const x1a = p1.x - p1.w + (2 * p1.w * i) / squares;
    const x1b = p1.x - p1.w + (2 * p1.w * (i + 1)) / squares;
    const x2a = p2.x - p2.w + (2 * p2.w * i) / squares;
    const x2b = p2.x - p2.w + (2 * p2.w * (i + 1)) / squares;
    polygon(ctx, x1a, p1.y, x1b, p1.y, x2b, p2.y, x2a, p2.y, i % 2 ? "#221c35" : "#fff7e8");
  }
}

function drawBoostPad(ctx, seg) {
  if (!seg.boostPad) return;
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const lane = seg.boostPad.lane;
  const w1 = p1.w * 0.30;
  const w2 = p2.w * 0.30;
  polygon(ctx,
    p1.x + p1.w * lane - w1, p1.y, p1.x + p1.w * lane + w1, p1.y,
    p2.x + p2.w * lane + w2, p2.y, p2.x + p2.w * lane - w2, p2.y, "#ffd60a");
  polygon(ctx,
    p1.x + p1.w * lane - w1 * 0.55, p1.y, p1.x + p1.w * lane, p1.y - (p1.y - p2.y) * 0.7,
    p2.x + p2.w * lane + w2 * 0.2, p2.y, p2.x + p2.w * lane - w2 * 0.2, p2.y, "#ff8a2a");
}

export function drawItemBox(ctx, x, y, size, time, taken) {
  if (taken > 0) return;
  const bob = Math.sin(time * 3.2 + x * 0.01) * size * 0.10;
  const squash = 0.72 + Math.abs(Math.cos(time * 2.4 + x * 0.01)) * 0.28;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(squash, 1);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.15);
  glow.addColorStop(0, "rgba(255,214,10,0.55)");
  glow.addColorStop(1, "rgba(255,214,10,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 1.2, -size * 1.2, size * 2.4, size * 2.4);
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18);
  const grad = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  grad.addColorStop(0, "#ffe97a");
  grad.addColorStop(0.55, "#ffb703");
  grad.addColorStop(1, "#fb8500");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.strokeStyle = "#fff7e8";
  ctx.stroke();
  ctx.fillStyle = "#7a2d8f";
  ctx.font = `900 ${size * 0.72}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 0, size * 0.04);
  ctx.restore();
}

function drawPepper(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(34,28,53,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.34, size * 0.55, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.42, size * 0.5, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2f8f57";
  ctx.lineWidth = Math.max(2, size * 0.12);
  ctx.beginPath();
  ctx.moveTo(size * 0.18, -size * 0.42);
  ctx.quadraticCurveTo(size * 0.42, -size * 0.72, size * 0.62, -size * 0.6);
  ctx.stroke();
  ctx.fillStyle = "#fff7e8";
  ctx.font = `900 ${size * 0.55}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("!", 0, 0);
  ctx.restore();
}

// One kart, drawn from behind: fat rear tyres, a rounded body in the racer's
// colour, helmet with a stripe, exhaust flames on boost, drift sparks, a
// bubble when shielded, and a full spin when a pepper lands.
export function drawKart(ctx, kart, x, y, size, time, showName) {
  const { body, suit } = kart.racer;
  ctx.save();
  ctx.translate(x, y);
  const spinAngle = kart.spin > 0 ? (1.05 - kart.spin) * Math.PI * 2 : 0;
  ctx.rotate(spinAngle + kart.steerVisual * 0.06 + (kart.drifting ? Math.sign(kart.drift || 1) * 0.16 : 0));
  const s = size / 100;

  ctx.fillStyle = "rgba(34,28,53,0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 6 * s, 58 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kart.boost > 0) {
    for (const side of [-1, 1]) {
      const flame = (26 + Math.sin(time * 42 + side) * 9) * s;
      const grad = ctx.createLinearGradient(0, 0, 0, flame + 18 * s);
      grad.addColorStop(0, "#fff3b0");
      grad.addColorStop(0.45, "#ffb703");
      grad.addColorStop(1, "rgba(232,72,63,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * 20 * s - 8 * s, 2 * s);
      ctx.lineTo(side * 20 * s + 8 * s, 2 * s);
      ctx.lineTo(side * 20 * s, flame + 16 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear tyres with hubcaps, then the body shell.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#221c35";
    roundRect(ctx, side * 52 * s - 15 * s, -34 * s, 30 * s, 40 * s, 9 * s);
    ctx.fill();
    ctx.fillStyle = "#f8f4ec";
    ctx.beginPath();
    ctx.arc(side * 52 * s, -14 * s, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(side * 52 * s, -14 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  const bodyGrad = ctx.createLinearGradient(0, -62 * s, 0, 4 * s);
  bodyGrad.addColorStop(0, body);
  bodyGrad.addColorStop(1, shade(body, -38));
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -50 * s, -58 * s, 100 * s, 58 * s, 20 * s);
  ctx.fill();
  ctx.strokeStyle = "rgba(34,28,53,0.85)";
  ctx.lineWidth = 3.5 * s;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  roundRect(ctx, -42 * s, -54 * s, 84 * s, 13 * s, 7 * s);
  ctx.fill();
  // Rear wing and number plate.
  ctx.fillStyle = shade(body, -55);
  roundRect(ctx, -56 * s, -76 * s, 112 * s, 13 * s, 6 * s);
  ctx.fill();
  ctx.fillStyle = "#fff7e8";
  roundRect(ctx, -17 * s, -40 * s, 34 * s, 26 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = "#221c35";
  ctx.font = `900 ${21 * s}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(kart.place), 0, -26 * s);
  // Exhausts.
  ctx.fillStyle = "#8d99ae";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 20 * s, -4 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#221c35";
    ctx.beginPath();
    ctx.arc(side * 20 * s, -4 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8d99ae";
  }

  // Driver: suit shoulders, arms to the wheel, helmet with a racing stripe.
  ctx.fillStyle = suit;
  roundRect(ctx, -27 * s, -82 * s, 54 * s, 34 * s, 15 * s);
  ctx.fill();
  ctx.strokeStyle = suit;
  ctx.lineWidth = 11 * s;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24 * s, -72 * s);
    ctx.lineTo(side * 38 * s, -52 * s);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff7e8";
  ctx.beginPath();
  ctx.arc(0, -96 * s, 24 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, -96 * s, 24 * s, Math.PI * 1.22, Math.PI * 1.78);
  ctx.lineTo(0, -96 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.arc(0, -96 * s, 24 * s, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineTo(0, -96 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-8 * s, -106 * s, 8 * s, 5 * s, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (kart.drifting && Math.abs(kart.drift) > 0.12) {
    const hot = Math.abs(kart.drift) > 0.55;
    ctx.fillStyle = hot ? "#ffb703" : "#4dd8ff";
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      const px = side * (48 + (i * 13) % 26) * s;
      const py = (2 + (i * 7) % 12) * s;
      ctx.beginPath();
      ctx.arc(px, py, (3.4 - (i % 3)) * s + 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (kart.shield > 0) {
    ctx.strokeStyle = "rgba(77,216,255,0.9)";
    ctx.fillStyle = "rgba(77,216,255,0.16)";
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.arc(0, -52 * s, 76 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(0, -52 * s, 70 * s, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.restore();

  if (showName && size > 46) {
    ctx.save();
    ctx.font = "800 15px Verdana, sans-serif";
    ctx.textAlign = "center";
    const label = `${kart.place}. ${kart.racer.driver}`;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = "rgba(34,28,53,0.72)";
    roundRect(ctx, x - w / 2, y - size * 1.42, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = "#fff7e8";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y - size * 1.42 + 13);
    ctx.restore();
  }
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amount, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amount, 0, 255);
  const b = clamp((n & 0xff) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Roadside scenery, one painter per kind, all vector shapes in the sunset palette.
export function drawScenery(ctx, kind, x, y, size, time) {
  const s = size / 100;
  ctx.save();
  ctx.translate(x, y);
  if (kind === "palm") {
    ctx.strokeStyle = "#8a5a33";
    ctx.lineWidth = 9 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10 * s, -70 * s, 26 * s, -128 * s);
    ctx.stroke();
    ctx.strokeStyle = "#2f8f57";
    ctx.lineWidth = 7 * s;
    for (let i = 0; i < 6; i++) {
      const a = -0.25 - i * 0.48 + Math.sin(time * 1.3 + i) * 0.03;
      ctx.beginPath();
      ctx.moveTo(26 * s, -128 * s);
      ctx.quadraticCurveTo(
        26 * s + Math.cos(a) * 52 * s, -128 * s + Math.sin(a) * 34 * s - 14 * s,
        26 * s + Math.cos(a) * 86 * s, -128 * s + Math.sin(a) * 52 * s + 22 * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#6b4226";
    for (const dx of [-8, 6]) { ctx.beginPath(); ctx.arc((26 + dx) * s, -120 * s, 8 * s, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === "lantern") {
    ctx.strokeStyle = "#4a3728";
    ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104 * s); ctx.stroke();
    const glow = ctx.createRadialGradient(0, -112 * s, 2, 0, -112 * s, 46 * s);
    glow.addColorStop(0, "rgba(255,214,120,0.9)");
    glow.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-48 * s, -160 * s, 96 * s, 96 * s);
    ctx.fillStyle = "#ffcf6e";
    roundRect(ctx, -15 * s, -132 * s, 30 * s, 40 * s, 12 * s);
    ctx.fill();
    ctx.strokeStyle = "#b3541e";
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  } else if (kind === "coral") {
    ctx.strokeStyle = "#ff7b9c";
    ctx.lineWidth = 10 * s;
    ctx.lineCap = "round";
    for (const [dx, h, lean] of [[-22, 58, -18], [0, 86, 4], [24, 64, 20], [-6, 44, -30]]) {
      ctx.beginPath();
      ctx.moveTo(dx * s, 0);
      ctx.quadraticCurveTo((dx + lean * 0.4) * s, -h * 0.6 * s, (dx + lean) * s, -h * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd6e0";
    for (const dx of [-40, 4, 44]) { ctx.beginPath(); ctx.arc(dx * s, -58 * s, 8 * s, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === "rock") {
    ctx.fillStyle = "#7d8597";
    ctx.beginPath();
    ctx.moveTo(-52 * s, 0); ctx.lineTo(-30 * s, -44 * s); ctx.lineTo(6 * s, -62 * s);
    ctx.lineTo(44 * s, -34 * s); ctx.lineTo(54 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#9aa5b1";
    ctx.beginPath();
    ctx.moveTo(-30 * s, -44 * s); ctx.lineTo(6 * s, -62 * s); ctx.lineTo(18 * s, -20 * s); ctx.lineTo(-14 * s, -16 * s);
    ctx.closePath(); ctx.fill();
  } else if (kind === "umbrella") {
    ctx.strokeStyle = "#fff7e8";
    ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6 * s, -78 * s); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#e8483f" : "#fff7e8";
      ctx.beginPath();
      ctx.moveTo(6 * s, -84 * s);
      ctx.arc(6 * s, -78 * s, 62 * s, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === "buoy") {
    ctx.fillStyle = "#e8483f";
    ctx.beginPath();
    ctx.moveTo(-24 * s, 0); ctx.lineTo(0, -58 * s); ctx.lineTo(24 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff7e8";
    ctx.fillRect(-15 * s, -30 * s, 30 * s, 10 * s);
  } else if (kind === "sign" || kind === "shortcutSign") {
    ctx.fillStyle = "#6b4226";
    ctx.fillRect(-4 * s, -64 * s, 8 * s, 64 * s);
    ctx.fillStyle = kind === "shortcutSign" ? "#ffd60a" : "#2d6cdf";
    roundRect(ctx, -46 * s, -112 * s, 92 * s, 52 * s, 9 * s);
    ctx.fill();
    ctx.strokeStyle = "#fff7e8";
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    ctx.fillStyle = kind === "shortcutSign" ? "#7a2d8f" : "#fff7e8";
    ctx.font = `900 ${kind === "shortcutSign" ? 19 : 24}px Verdana, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind === "shortcutSign" ? "CUT →" : "GP", 0, -85 * s);
    if (kind === "shortcutSign") {
      ctx.font = `800 ${13 * s}px Verdana, sans-serif`;
      ctx.fillText("TIDEPOOL", 0, -64 * s);
    }
  } else if (kind === "banner") {
    ctx.strokeStyle = "rgba(255,247,232,0.85)";
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-300 * s, -210 * s);
    ctx.quadraticCurveTo(0, -168 * s, 300 * s, -210 * s);
    ctx.stroke();
    const colours = ["#e8483f", "#ffb703", "#37c978", "#22b8cf", "#c77dff"];
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const bx = lerp(-300, 300, t) * s;
      const by = (-210 + Math.sin(t * Math.PI) * 34) * s;
      ctx.fillStyle = colours[i % colours.length];
      ctx.beginPath();
      ctx.moveTo(bx - 13 * s, by);
      ctx.lineTo(bx + 13 * s, by);
      ctx.lineTo(bx, by + 30 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === "grandstand") {
    ctx.fillStyle = "#5a4a7a";
    roundRect(ctx, -150 * s, -96 * s, 300 * s, 96 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = "#e8483f";
    polygon(ctx, -162 * s, -96 * s, 162 * s, -96 * s, 132 * s, -132 * s, -132 * s, -132 * s, "#e8483f");
    const crowd = ["#ffd60a", "#4dd8ff", "#ff8fab", "#b8f1cc", "#fff7e8"];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = crowd[(i + row * 3) % crowd.length];
        ctx.beginPath();
        ctx.arc((-132 + i * 15.5) * s, (-76 + row * 20 + Math.sin(time * 5 + i) * 2) * s, 5.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === "arch") {
    // The finish arch: two striped pillars and a chequered banner.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#e8483f" : "#fff7e8";
        ctx.fillRect(side * 300 * s - 17 * s, (-i * 42 - 42) * s, 34 * s, 42 * s);
      }
    }
    ctx.fillStyle = "#221c35";
    roundRect(ctx, -330 * s, -308 * s, 660 * s, 62 * s, 14 * s);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? "#fff7e8" : "#221c35";
        ctx.fillRect((-322 + i * 40.5) * s, (-308 + j * 14) * s, 40 * s, 14 * s);
      }
    }
    ctx.fillStyle = "#ffd60a";
    ctx.font = `900 ${34 * s}px Verdana, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MARMALADE REEF GRAND PRIX", 0, -262 * s);
  }
  ctx.restore();
}

function ordinal(n) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return n + suffix;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

export function drawHud(ctx, state) {
  const { player } = state;
  ctx.save();
  ctx.textBaseline = "middle";

  // Place and lap, top left — the two numbers a kart racer lives by.
  ctx.fillStyle = "rgba(34,28,53,0.78)";
  roundRect(ctx, 22, 20, 252, 104, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,10,0.85)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffd60a";
  ctx.font = "900 62px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(ordinal(player.place), 42, 62);
  ctx.fillStyle = "#fff7e8";
  ctx.font = "800 25px Verdana, sans-serif";
  ctx.fillText(`/ ${state.karts.length}`, 158, 74);
  ctx.font = "900 27px Verdana, sans-serif";
  ctx.fillStyle = "#4dd8ff";
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 42, 104);
  if (player.lap === RACE.laps && !player.finished) {
    ctx.fillStyle = "#ff8fab";
    ctx.font = "900 19px Verdana, sans-serif";
    ctx.fillText("FINAL LAP!", 172, 104);
  }

  // Race clock and speed, top right.
  ctx.fillStyle = "rgba(34,28,53,0.78)";
  roundRect(ctx, W - 274, 20, 252, 104, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(77,216,255,0.8)";
  ctx.stroke();
  ctx.textAlign = "right";
  ctx.fillStyle = "#fff7e8";
  ctx.font = "900 38px Verdana, sans-serif";
  ctx.fillText(formatTime(state.raceTime), W - 44, 54);
  const kmh = Math.round(player.speed / RACE.topSpeed * 148);
  ctx.fillStyle = player.boost > 0 ? "#ffd60a" : "#4dd8ff";
  ctx.font = "900 30px Verdana, sans-serif";
  ctx.fillText(`${kmh} km/h`, W - 44, 100);

  // Current section, top centre.
  const section = segmentAt(state.track, player.z).section;
  ctx.textAlign = "center";
  ctx.font = "900 24px Verdana, sans-serif";
  const sw = ctx.measureText(section.toUpperCase()).width + 44;
  ctx.fillStyle = "rgba(34,28,53,0.66)";
  roundRect(ctx, W / 2 - sw / 2, 22, sw, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(section.toUpperCase(), W / 2, 44);

  // Wake Draft meter + live gaps, under the section pill: how close the
  // kart ahead is, how close the one behind is, and whether riding a
  // rival's reef wake is charging your next boost.
  if (state.phase === "racing") {
    const gap = (v) => v === null || v === undefined ? "—" : v.toFixed(1) + "s";
    const label = `WAKE DRAFT  ▲${gap(player.gapAhead)}  ▼${gap(player.gapBehind)}`;
    ctx.font = "900 21px Verdana, sans-serif";
    const ww = Math.max(330, ctx.measureText(label).width + 48);
    ctx.fillStyle = player.wakeTarget ? "rgba(14,84,110,0.88)" : "rgba(34,28,53,0.66)";
    roundRect(ctx, W / 2 - ww / 2, 72, ww, 52, 16);
    ctx.fill();
    ctx.strokeStyle = player.wakeTarget ? "#4dd8ff" : "rgba(184,241,255,0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#dff6ff";
    ctx.fillText(label, W / 2, 92);
    ctx.fillStyle = "rgba(255,247,232,0.25)";
    roundRect(ctx, W / 2 - ww / 2 + 16, 104, ww - 32, 12, 6);
    ctx.fill();
    if (player.wakeCharge > 0.01) {
      ctx.fillStyle = player.wakeCharge > 0.8 ? "#ffd60a" : "#4dd8ff";
      roundRect(ctx, W / 2 - ww / 2 + 16, 104, (ww - 32) * player.wakeCharge, 12, 6);
      ctx.fill();
    }
  }

  drawItemSlot(ctx, state);
  drawMinimap(ctx, state);
  drawStandings(ctx, state);

  if (player.drifting || Math.abs(player.drift) > 0.03) {
    const charge = Math.abs(player.drift);
    ctx.fillStyle = "rgba(34,28,53,0.75)";
    roundRect(ctx, W / 2 - 130, H - 152, 260, 34, 17);
    ctx.fill();
    ctx.fillStyle = charge > 0.55 ? "#ffb703" : "#4dd8ff";
    roundRect(ctx, W / 2 - 122, H - 144, 244 * charge, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#fff7e8";
    ctx.font = "900 16px Verdana, sans-serif";
    ctx.fillText(charge > 0.55 ? "DRIFT BOOST READY — RELEASE!" : "DRIFTING…", W / 2, H - 134);
  }
  if (player.boostCharges > 0) {
    ctx.fillStyle = "#ffd60a";
    ctx.font = "900 22px Verdana, sans-serif";
    ctx.fillText(`★ × ${player.boostCharges} — SPACE TO BOOST`, W / 2, H - 196);
  }
  ctx.restore();
}

function drawItemSlot(ctx, state) {
  const { player } = state;
  const x = 22, y = H - 158, size = 112;
  ctx.fillStyle = "rgba(34,28,53,0.82)";
  roundRect(ctx, x, y, size, size, 20);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = player.item ? ITEMS[player.item].colour : "rgba(255,247,232,0.4)";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (player.itemRolling > 0) {
    const icons = ["☄", "◎", "✸", "🧲"];
    ctx.font = "54px Verdana, sans-serif";
    ctx.fillText(icons[Math.floor(state.time * 14) % icons.length], x + size / 2, y + 46);
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "900 16px Verdana, sans-serif";
    ctx.fillText("ROLLING…", x + size / 2, y + 90);
  } else if (player.item) {
    ctx.fillStyle = ITEMS[player.item].colour;
    ctx.font = player.item === "triple" ? "34px Verdana, sans-serif" : "56px Verdana, sans-serif";
    ctx.fillText(ITEMS[player.item].icon, x + size / 2, y + 44);
    ctx.fillStyle = "#fff7e8";
    ctx.font = `900 ${ITEMS[player.item].label.length > 11 ? 12 : 15}px Verdana, sans-serif`;
    ctx.fillText(ITEMS[player.item].label.toUpperCase(), x + size / 2, y + 88);
  } else {
    ctx.fillStyle = "rgba(255,247,232,0.45)";
    ctx.font = "900 44px Verdana, sans-serif";
    ctx.fillText("?", x + size / 2, y + 46);
    ctx.font = "800 14px Verdana, sans-serif";
    ctx.fillText("ITEM", x + size / 2, y + 88);
  }
  ctx.fillStyle = "rgba(255,247,232,0.85)";
  ctx.font = "700 13px Verdana, sans-serif";
  ctx.fillText("SPACE", x + size / 2, y + size + 14);
}

function drawMinimap(ctx, state) {
  const boxX = W - 196, boxY = H - 216, boxW = 174, boxH = 196;
  ctx.fillStyle = "rgba(34,28,53,0.72)";
  roundRect(ctx, boxX, boxY, boxW, boxH, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,247,232,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const pts = state.outline;
  ctx.strokeStyle = "#f2d492";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = boxX + 18 + p.x * (boxW - 36);
    const y = boxY + 16 + p.y * (boxH - 34);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#4a4e69";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  for (const kart of state.karts) {
    const frac = (((kart.z % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const idx = Math.floor(frac * pts.length) % pts.length;
    const p = pts[idx];
    const x = boxX + 18 + p.x * (boxW - 36);
    const y = boxY + 16 + p.y * (boxH - 34);
    ctx.fillStyle = kart.racer.body;
    ctx.strokeStyle = kart.isPlayer ? "#fff7e8" : "#221c35";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  const x = 22, y = 140;
  ctx.fillStyle = "rgba(34,28,53,0.62)";
  roundRect(ctx, x, y, 178, sorted.length * 24 + 14, 14);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  sorted.forEach((kart, i) => {
    const ry = y + 19 + i * 24;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath();
    ctx.arc(x + 22, ry, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? "#ffd60a" : "#fff7e8";
    ctx.font = kart.isPlayer ? "900 17px Verdana, sans-serif" : "700 16px Verdana, sans-serif";
    ctx.fillText(`${kart.place}. ${kart.isPlayer ? "YOU (Pip)" : kart.racer.driver}`, x + 40, ry);
    if (kart.finished) {
      ctx.fillStyle = "#37c978";
      ctx.font = "900 14px Verdana, sans-serif";
      ctx.fillText("FIN", x + 140, ry);
    }
  });
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  const remain = state.banner.until - state.time;
  const alpha = clamp(Math.min(remain, 0.35) / 0.35, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 64px Verdana, sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(34,28,53,0.9)";
  ctx.strokeText(state.banner.text, W / 2, 258);
  ctx.fillStyle = state.banner.colour || "#ffd60a";
  ctx.fillText(state.banner.text, W / 2, 258);
  if (state.banner.sub) {
    ctx.font = "800 26px Verdana, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeText(state.banner.sub, W / 2, 306);
    ctx.fillStyle = "#fff7e8";
    ctx.fillText(state.banner.sub, W / 2, 306);
  }
  ctx.restore();
}

export function drawCountdown(ctx, state) {
  if (state.phase !== "countdown" && state.phase !== "grid") return;
  const lights = state.phase === "grid" ? 0 : Math.min(3, Math.floor(3.6 - state.countdown) + 1);
  ctx.save();
  ctx.fillStyle = "rgba(34,28,53,0.85)";
  roundRect(ctx, W / 2 - 150, 96, 300, 92, 22);
  ctx.fill();
  ctx.strokeStyle = "#ffd60a";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lights ? "#e8483f" : "#4a4e69";
    ctx.beginPath();
    ctx.arc(W / 2 - 84 + i * 84, 134, 30, 0, Math.PI * 2);
    ctx.fill();
    if (i < lights) {
      ctx.fillStyle = "rgba(255,120,110,0.5)";
      ctx.beginPath();
      ctx.arc(W / 2 - 84 + i * 84, 134, 42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#fff7e8";
  ctx.font = "900 19px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(state.phase === "grid" ? "ON THE GRID — READY?" : "READY…", W / 2, 176);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = "rgba(34,28,53,0.45)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 84px Verdana, sans-serif";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#221c35";
  ctx.strokeText("MARMALADE REEF", W / 2, 150);
  const grad = ctx.createLinearGradient(0, 105, 0, 195);
  grad.addColorStop(0, "#ffe97a");
  grad.addColorStop(1, "#fb8500");
  ctx.fillStyle = grad;
  ctx.fillText("MARMALADE REEF", W / 2, 150);
  ctx.font = "900 52px Verdana, sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeText("GRAND PRIX", W / 2, 222);
  ctx.fillStyle = "#4dd8ff";
  ctx.fillText("GRAND PRIX", W / 2, 222);
  ctx.font = "800 25px Verdana, sans-serif";
  ctx.fillStyle = "#fff7e8";
  ctx.fillText("8 karts · 3 laps · drift boosts · comeback items · one hidden shortcut", W / 2, 282);
  ctx.fillStyle = "rgba(34,28,53,0.82)";
  roundRect(ctx, W / 2 - 330, 322, 660, 150, 20);
  ctx.fill();
  ctx.strokeStyle = "#ffd60a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "800 21px Verdana, sans-serif";
  ctx.fillText("Hit the glowing ? boxes. Drift the bends, release for boost.", W / 2, 356);
  ctx.fillText("Last place rolls the best items. Find the Tidepool Cut!", W / 2, 390);
  ctx.fillStyle = "#fff7e8";
  ctx.font = "700 18px Verdana, sans-serif";
  ctx.fillText(CONTROLS_TEXT, W / 2, 434);
  const pulse = 1 + Math.sin(state.time * 4) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 540);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#e8483f";
  roundRect(ctx, -190, -38, 380, 76, 38);
  ctx.fill();
  ctx.strokeStyle = "#fff7e8";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#fff7e8";
  ctx.font = "900 34px Verdana, sans-serif";
  ctx.fillText("▶  START RACE", 0, 2);
  ctx.restore();
  ctx.restore();
}

export function drawFinish(ctx, state) {
  const player = state.player;
  ctx.save();
  ctx.fillStyle = "rgba(34,28,53,0.72)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 92px Verdana, sans-serif";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#221c35";
  const headline = player.place === 1 ? "🏆 1st PLACE!" : `${ordinal(player.place)} PLACE`;
  ctx.strokeText(headline, W / 2, 170);
  ctx.fillStyle = player.place === 1 ? "#ffd60a" : "#fff7e8";
  ctx.fillText(headline, W / 2, 170);
  ctx.font = "800 30px Verdana, sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(`Marmalade Reef Grand Prix · ${formatTime(state.raceTime)} · best lap ${formatTime(state.bestLap || state.raceTime)}`, W / 2, 238);
  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  ctx.fillStyle = "rgba(34,28,53,0.88)";
  roundRect(ctx, W / 2 - 270, 282, 540, sorted.length * 40 + 30, 20);
  ctx.fill();
  ctx.strokeStyle = "#ffd60a";
  ctx.lineWidth = 3;
  ctx.stroke();
  sorted.forEach((kart, i) => {
    const y = 322 + i * 40;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath();
    ctx.arc(W / 2 - 216, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = kart.isPlayer ? "#ffd60a" : "#fff7e8";
    ctx.font = kart.isPlayer ? "900 26px Verdana, sans-serif" : "700 24px Verdana, sans-serif";
    ctx.fillText(`${ordinal(kart.place)}  ${kart.isPlayer ? "YOU (Pip)" : kart.racer.driver}`, W / 2 - 186, y);
    ctx.textAlign = "right";
    ctx.font = "700 20px Verdana, sans-serif";
    ctx.fillStyle = "#b8c0d8";
    ctx.fillText(kart.finished ? formatTime(kart.finishTime || state.raceTime) : "racing…", W / 2 + 226, y);
    ctx.textAlign = "center";
  });
  ctx.fillStyle = "#fff7e8";
  ctx.font = "900 26px Verdana, sans-serif";
  ctx.fillText("Press ENTER or click to race again", W / 2, 282 + sorted.length * 40 + 72);
  ctx.restore();
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot || 0);
    if (p.kind === "confetti") ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    else { ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}

// The full frame: sky, road back-to-front with everything on it, the player
// kart large in the foreground, then HUD and overlays.
export function render(ctx, state) {
  const { track, player } = state;
  drawSky(ctx, state);

  const gridView = state.phase === "grid" || state.phase === "title";
  const rawCameraZ = gridView ? track.length - 2700 : player.z - RACE.segmentLength * 2.1;
  const cameraZ = ((rawCameraZ % track.length) + track.length) % track.length;
  const playerSeg = segmentAt(track, player.z);
  const cameraY = RACE.cameraHeight + (gridView ? 720 : playerSeg.p1.world.y);
  const cameraX = gridView ? 0 : player.lane * RACE.roadHalfWidth * 0.82;
  const baseSeg = segmentAt(track, cameraZ);
  const basePct = ((cameraZ % RACE.segmentLength) + RACE.segmentLength) % RACE.segmentLength / RACE.segmentLength;
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);

  const drawn = [];
  for (let n = 0; n < RACE.drawDistance; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.total];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / RACE.drawDistance, 2) * 0.92;
    seg.clip = maxY;
    const loopOffset = seg.looped ? track.length : 0;
    const camZ = cameraZ - loopOffset;
    project(seg.p1, cameraX - x, cameraY, camZ);
    project(seg.p2, cameraX - x - dx, cameraY, camZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= RACE.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    maxY = seg.p1.screen.y;
    drawn.push(seg);
  }

  // Road first, far to near, so nearer ground never paints over the track.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const alt = Math.floor(seg.index / 3) % 2 === 0;
    const sandy = /Causeway|Harbour|Finish/.test(seg.section);
    drawSegment(ctx, seg, {
      ground: sandy ? (alt ? PALETTE.sand : PALETTE.sandDark) : (alt ? PALETTE.grass : PALETTE.grassDark),
      road: alt ? PALETTE.road : PALETTE.roadDark,
      rumble: alt ? PALETTE.rumbleB : PALETTE.rumbleA,
      lane: alt ? PALETTE.lane : null,
    });
    drawBoostPad(ctx, seg);
  }

  // Sprites, item boxes, hazards and rival karts, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const p = seg.p1.screen;
    const scale = p.scale;
    for (const sprite of seg.sprites) {
      const sx = p.x + scale * sprite.offset * RACE.roadHalfWidth * W / 2;
      const kindScale = { arch: 0.34, banner: 0.42, grandstand: 0.55 }[sprite.kind] || 0.62;
      const size = Math.min(p.w * kindScale * sprite.scale, sprite.kind === "arch" ? 560 : 360);
      if (size > 4) drawScenery(ctx, sprite.kind, sx, p.y, size, state.time);
    }
    for (const box of seg.itemBoxes) {
      const bx = p.x + p.w * box.lane;
      const size = Math.max(6, p.w * 0.22);
      drawItemBox(ctx, bx, p.y - size * 0.85, size, state.time + box.spin, box.taken);
    }
    for (const hazard of state.hazards) {
      if (segmentAt(track, hazard.z).index === seg.index) {
        drawPepper(ctx, p.x + p.w * hazard.lane, p.y, Math.max(8, p.w * 0.22));
      }
    }
    for (const kart of state.karts) {
      if (kart.isPlayer && !gridView) continue;
      if (segmentAt(track, kart.z).index !== seg.index) continue;
      const kx = p.x + p.w * kart.lane;
      const size = Math.max(10, p.w * 0.34);
      drawKart(ctx, kart, kx, p.y + Math.abs(Math.sin(state.time * 9 + kart.wobble)) * size * 0.02, size, state.time, !kart.isPlayer);
    }
    if (seg.fog > 0.03) {
      ctx.fillStyle = `rgba(255,179,107,${seg.fog * 0.34})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
  }

  if (!gridView) {
    const bounce = Math.abs(Math.sin(state.time * 11)) * (player.speed / RACE.topSpeed) * 5 + player.bump * 7;
    const px = W / 2 + player.steerVisual * 26;
    const py = H - 26 - bounce;
    if (player.boost > 0) {
      ctx.fillStyle = "rgba(255,183,3,0.20)";
      ctx.beginPath();
      ctx.ellipse(px, py - 90, 190, 150, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKart(ctx, player, px, py, 218, state.time, false);
    if (player.magnetTime > 0 && player.magnetTarget) {
      ctx.strokeStyle = "rgba(199,125,255,0.85)";
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(px, py - 190);
      ctx.quadraticCurveTo(W / 2 + 90, H * 0.42, W / 2 + 40, H * 0.36);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawParticles(ctx, state);
  if (state.phase !== "title") drawHud(ctx, state);
  drawBanner(ctx, state);
  drawCountdown(ctx, state);
  if (state.phase === "title") drawTitle(ctx, state);
  if (state.phase === "finished") drawFinish(ctx, state);
}
