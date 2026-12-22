// track.js — Marmalade Reef circuit: one lap built from named sections, so
// the racing line is worth learning: a harbour straight, palm S-bends, the
// Lantern Hairpin with its hidden Tidepool Cut shortcut, a lagoon causeway
// full of item boxes, and a sunset sweep back to the finish arch.

import { RACE } from "./config.js";
import { makeRng, easeIn, easeInOut, lerp } from "./random.js";

export const SECTIONS = [
  { name: "Harbour Straight", enter: 25, hold: 35, leave: 25, curve: 0, hill: 0 },
  { name: "Palm S-Bends", enter: 30, hold: 30, leave: 30, curve: 2.2, hill: 18 },
  { name: "Palm S-Bends", enter: 30, hold: 30, leave: 30, curve: -2.6, hill: -12 },
  { name: "Coral Climb", enter: 35, hold: 35, leave: 35, curve: 1.4, hill: 55 },
  { name: "Lantern Hairpin", enter: 28, hold: 42, leave: 28, curve: -4.6, hill: -20 },
  { name: "Lagoon Causeway", enter: 25, hold: 55, leave: 25, curve: 0.7, hill: -8 },
  { name: "Shell Chicane", enter: 22, hold: 22, leave: 22, curve: 3.4, hill: 10 },
  { name: "Shell Chicane", enter: 22, hold: 22, leave: 22, curve: -3.4, hill: -10 },
  { name: "Sunset Sweep", enter: 40, hold: 45, leave: 40, curve: 2.0, hill: -33 }, // hills sum to zero: the lap closes flat
  { name: "Finish Straight", enter: 20, hold: 30, leave: 20, curve: 0, hill: 0 },
];

// Where the item boxes float, as fractions of a lap, with their lane offsets.
// A row of five across the road is the classic kart-racer promise: hit one.
export const ITEM_ROWS = [0.055, 0.24, 0.46, 0.63, 0.82];
export const ITEM_LANES = [-0.72, -0.36, 0, 0.36, 0.72];

// The Tidepool Cut: inside the Lantern Hairpin (a left-hander) a sandy
// causeway runs along the inside edge. Steer onto it and the tide carries
// you — faster progress, but the sand bites if you linger past its end.
export const SHORTCUT = { from: 0.405, to: 0.475, lane: -1.28, name: "Tidepool Cut" };

// Boost pads reward the brave line on the causeway and the sweep.
export const BOOST_PADS = [
  { at: 0.585, lane: -0.45 }, { at: 0.60, lane: 0.45 },
  { at: 0.885, lane: 0 }, { at: 0.155, lane: 0.5 },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * RACE.segmentLength }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * RACE.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    itemBoxes: [],
    boostPad: null,
    shortcut: false,
    section: "",
    fog: 0,
    clip: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill, name) {
  const startY = lastY(segments);
  const endY = startY + hill * RACE.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  for (let i = segments.length - total; i < segments.length; i++) segments[i].section = name;
}

// Scenery is placed once, seeded, so every lap looks the same and the
// screenshots are honest renders of the shipped track.
function dressTrack(segments, rng) {
  const kinds = ["palm", "palm", "lantern", "coral", "rock", "sign", "umbrella", "buoy"];
  for (let i = 8; i < segments.length; i++) {
    const seg = segments[i];
    const roll = rng();
    if (roll < 0.62) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], offset: side * (1.7 + rng() * 2.6), scale: 0.8 + rng() * 0.9 });
    }
    if (roll > 0.86) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], offset: side * (2.4 + rng() * 3.4), scale: 1 + rng() * 1.1 });
    }
    if (i % 46 === 0) seg.sprites.push({ kind: "banner", offset: 0, scale: 1 });
    if (i % 92 === 40) seg.sprites.push({ kind: "grandstand", offset: -3.4, scale: 1.5 });
    if (i % 92 === 86) seg.sprites.push({ kind: "grandstand", offset: 3.4, scale: 1.5 });
  }
  // The finish arch straddles segment 2 so the grid sits under it.
  segments[2].sprites.push({ kind: "arch", offset: 0, scale: 1 });
  segments[3].sprites.push({ kind: "arch", offset: 0, scale: 1 });
}

export function buildTrack() {
  const segments = [];
  for (const s of SECTIONS) addRoad(segments, s.enter, s.hold, s.leave, s.curve, s.hill, s.name);
  const rng = makeRng(20261222);
  dressTrack(segments, rng);
  const total = segments.length;
  for (const rowAt of ITEM_ROWS) {
    const seg = segments[Math.floor(rowAt * total) % total];
    for (const lane of ITEM_LANES) seg.itemBoxes.push({ lane, taken: 0, spin: rng() * 6.28 });
  }
  for (const pad of BOOST_PADS) {
    segments[Math.floor(pad.at * total) % total].boostPad = { lane: pad.lane };
  }
  const from = Math.floor(SHORTCUT.from * total);
  const to = Math.floor(SHORTCUT.to * total);
  for (let i = from; i <= to; i++) segments[i % total].shortcut = true;
  segments[from].sprites.push({ kind: "shortcutSign", offset: -1.9, scale: 1.1 });
  return {
    segments,
    total,
    length: total * RACE.segmentLength,
    shortcutFrom: from,
    shortcutTo: to,
  };
}

export function segmentAt(track, z) {
  const n = track.total;
  const idx = Math.floor(z / RACE.segmentLength) % n;
  return track.segments[(idx + n) % n];
}

// A closed outline of the circuit for the minimap, integrated from curvature.
export function trackOutline(track) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of track.segments) {
    heading += seg.curve * 0.0038;
    x += Math.cos(heading) * 10;
    y += Math.sin(heading) * 10;
    if (seg.index % 6 === 0) points.push({ x, y, index: seg.index });
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  return points.map((p) => ({
    x: (p.x - minX) / Math.max(maxX - minX, 1),
    y: (p.y - minY) / Math.max(maxY - minY, 1),
    index: p.index,
  }));
}

export function lapFraction(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return wrapped / track.length;
}

export { lerp };
