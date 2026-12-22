// karts.js — how a kart drives: throttle, steering, the drift that charges
// a boost, the spin that happens exactly once per hit, and the rival brains
// that hold a racing line, chase item boxes, and answer back with items.

import { RACE, RACERS } from "./config.js";
import { clamp, rngRange } from "./random.js";
import { segmentAt, lapFraction } from "./track.js";

export function createKart(racerIndex, gridSlot) {
  const racer = RACERS[racerIndex];
  // Two-column starting grid, player in the second row with room to attack.
  const column = gridSlot % 2 === 0 ? -0.46 : 0.46;
  const row = Math.floor(gridSlot / 2);
  return {
    racer,
    isPlayer: racerIndex === 0,
    z: -row * RACE.segmentLength * 3.1,
    lane: column,
    speed: 0,
    steerVisual: 0,
    drift: 0,          // -1..1, sign is drift direction, magnitude is charge
    drifting: false,
    boost: 0,          // seconds of boost left
    boostCharges: 0,   // triple-comet charges in hand
    spin: 0,           // seconds of spin left; one hit, one spin
    shield: 0,
    item: null,
    itemRolling: 0,    // roulette timer after an item box
    lap: 1,
    finished: false,
    finishTime: 0,
    place: gridSlot + 1,
    progress: 0,       // total race distance, laps included
    wobble: Math.random() * 6.28,
    aiLaneTarget: column,
    aiThink: Math.random(),
    aiItemTimer: 0,
    bump: 0,
    offRoad: false,
    onShortcut: false,
    wakeCharge: 0,     // 0..1, fills in a rival's reef wake (see main.js)
    wakeTarget: null,  // the kart whose wake we are riding, if any
    gapAhead: null,    // seconds to the kart one place ahead
    gapBehind: null,   // seconds to the kart one place behind
    tidalSurge: false, // final-lap tide running through the Tidepool Cut
  };
}

export function createGrid() {
  // Player starts 4th of 8: three rivals to hunt, four in the mirrors.
  const order = [1, 5, 2, 0, 3, 7, 4, 6];
  return order.map((racerIndex, slot) => createKart(racerIndex, slot));
}

export function raceProgress(kart, track) {
  // z accumulates across laps and starts negative on the grid, so it is
  // already total race distance — no wrapping, no grid-order surprises.
  return kart.z;
}

export function updatePlaces(karts, track) {
  const sorted = [...karts].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  return sorted;
}

// One physics step shared by player and rivals: inputs differ, karts don't.
export function driveKart(kart, input, dt, track, events) {
  const seg = segmentAt(track, kart.z);
  const speedPct = kart.speed / RACE.topSpeed;
  const boosting = kart.boost > 0;
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.bump > 0) kart.bump -= dt * 3;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - RACE.brake * 0.55 * dt);
    kart.drift = 0;
    kart.drifting = false;
  } else {
    const top = boosting ? RACE.boostSpeed : RACE.topSpeed * (kart.isPlayer ? 1 : kart.racer.skill);
    const speedBefore = kart.speed;
    if (input.throttle) kart.speed += RACE.accel * dt * (boosting ? 1.7 : 1);
    else kart.speed -= RACE.coastDrag * dt;
    if (input.brake) kart.speed -= RACE.brake * dt;
    if (boosting) kart.speed += (RACE.boostSpeed - kart.speed) * Math.min(1, dt * 2.4);
    // Cap at the kart's top speed; after a boost, bleed back down to it
    // (the cap is anchored to last frame's speed so throttle cannot creep).
    const cap = Math.max(top, speedBefore - RACE.coastDrag * 1.6 * dt);
    kart.speed = clamp(kart.speed, 0, cap);

    // Steering: full lock at speed, gentler when crawling, sharper in a drift.
    const steerAuthority = (0.35 + 0.65 * Math.min(1, speedPct * 1.6)) * (kart.drifting ? 1.45 : 1);
    kart.lane += input.steer * RACE.steerRate * steerAuthority * dt;
    kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 9);

    // The curve throws you wide; drifting into it is how you fight back.
    kart.lane -= seg.curve * speedPct * RACE.centrifugal * dt * (kart.drifting ? 0.45 : 1);

    // Drift: hold the button while steering through a bend to charge, let
    // go to spend it. Blue sparks, then orange, then the boost itself.
    const inCurve = Math.abs(seg.curve) > 0.9;
    if (input.drift && input.steer !== 0 && kart.speed > RACE.topSpeed * 0.42) {
      if (!kart.drifting) { kart.drifting = true; kart.drift = 0; }
      const charge = inCurve ? RACE.driftChargeRate : RACE.driftChargeRate * 0.35;
      kart.drift = clamp(kart.drift + Math.sign(input.steer) * charge * dt, -1, 1);
      kart.speed -= kart.speed * 0.12 * dt;
    } else if (kart.drifting) {
      kart.drifting = false;
      if (Math.abs(kart.drift) > 0.55) {
        kart.boost = Math.max(kart.boost, RACE.driftBoostTime * Math.abs(kart.drift));
        events.push({ type: "driftBoost", kart });
      }
      kart.drift = 0;
    }
  }

  // Surfaces: road, rumble, sand, and the Tidepool Cut causeway.
  const absLane = Math.abs(kart.lane);
  kart.onShortcut = seg.shortcut && kart.lane < -1.02 && kart.lane > -1.62;
  kart.offRoad = absLane > 1.04 && !kart.onShortcut;
  if (kart.offRoad && kart.speed > RACE.offRoadTopSpeed) {
    kart.speed -= RACE.offRoadDrag * dt;
    kart.bump = Math.min(1, kart.bump + dt * 6);
  }
  kart.lane = clamp(kart.lane, -1.85, 1.85);

  // Advance. The shortcut's tide current carries you a little further per
  // second — that, plus the shorter line, is the whole secret. On the final
  // lap the tide turns: the Tidal Surge runs harder through the Cut, so the
  // brave line is worth even more exactly when the race is decided.
  kart.tidalSurge = kart.onShortcut && kart.lap >= RACE.laps;
  const carry = kart.tidalSurge ? 1.30 : kart.onShortcut ? 1.16 : 1;
  const beforeLap = Math.floor(kart.z / track.length);
  kart.z += kart.speed * dt * carry;
  const afterLap = Math.floor(kart.z / track.length);
  if (afterLap > beforeLap && kart.z > 0) {
    kart.lap = afterLap + 1;
    events.push({ type: "lap", kart, lap: kart.lap });
    if (kart.lap > RACE.laps && !kart.finished) {
      kart.finished = true;
      events.push({ type: "finish", kart });
    }
  }
  kart.progress = raceProgress(kart, track);
  return seg;
}

// Rival brains: aim for the inside of the next bend, detour for item boxes,
// dodge pepper poppers, and use items when the moment is ripe. A gentle
// rubber band keeps the pack honest without ever teleporting anyone.
export function rivalInput(kart, dt, track, player, rng) {
  const seg = segmentAt(track, kart.z + RACE.segmentLength * 6);
  kart.aiThink -= dt;
  if (kart.aiThink <= 0) {
    kart.aiThink = rngRange(rng, 0.35, 0.8);
    const inside = seg.curve > 0.6 ? 0.55 : seg.curve < -0.6 ? -0.55 : 0;
    kart.aiLaneTarget = clamp(inside + rngRange(rng, -0.35, 0.35), -0.85, 0.85);
    // Sometimes a rival who knows the secret takes the Tidepool Cut.
    const frac = lapFraction(track, kart.z);
    if (frac > 0.37 && frac < 0.405 && rng() < 0.4) kart.aiLaneTarget = -1.3;
  }
  const steer = clamp((kart.aiLaneTarget - kart.lane) * 2.2, -1, 1);
  const gap = raceProgress(player, track) - raceProgress(kart, track);
  const rubber = clamp(gap / (track.length * 0.30), -0.02, 0.085);
  const targetSpeed = RACE.topSpeed * (kart.racer.skill + rubber);
  return {
    throttle: kart.speed < targetSpeed,
    brake: Math.abs(seg.curve) > 3.6 && kart.speed > RACE.topSpeed * 0.78,
    steer,
    drift: Math.abs(seg.curve) > 2.4 && Math.abs(steer) > 0.25,
  };
}

export function spinKart(kart, events, cause) {
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push({ type: "shieldPop", kart, cause });
    return false;
  }
  if (kart.spin > 0) return false; // already spinning: exactly once per hit
  kart.spin = RACE.spinTime;
  kart.boost = 0;
  events.push({ type: "spin", kart, cause });
  return true;
}
