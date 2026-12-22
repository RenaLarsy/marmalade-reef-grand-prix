// main.js — Marmalade Reef Grand Prix: wires the track, karts, items, input,
// audio and renderer into one race: title, grid, countdown, three laps of
// drift boosts and comeback items, and a finish under the chequered arch.

import { RACE, ITEMS } from "./config.js";
import { makeRng, clamp } from "./random.js";
import { buildTrack, trackOutline, segmentAt } from "./track.js";
import { createGrid, driveKart, rivalInput, updatePlaces, raceProgress } from "./karts.js";
import { collectItemBoxes, useItem, spendBoostCharge, updateHazards } from "./items.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { render } from "./render.js";
import { applyShotPreset } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();
const rng = makeRng(987654321);

function freshRace() {
  const track = buildTrack();
  const karts = createGrid();
  return {
    track,
    outline: trackOutline(track),
    karts,
    player: karts.find((k) => k.isPlayer),
    hazards: [],
    particles: [],
    phase: "title",
    time: 0,
    raceTime: 0,
    countdown: 3.6,
    countStep: 4,
    skyOffset: 0,
    banner: null,
    lapStart: 0,
    bestLap: 0,
    finishedAt: 0,
  };
}

let state = freshRace();
const shotName = new URLSearchParams(location.search).get("shot");
const shotMode = shotName ? applyShotPreset(state, shotName) : false;

function banner(text, sub, colour = "#ffd60a", seconds = 2.4) {
  state.banner = { text, sub, colour, until: state.time + seconds };
}

function burst(x, y, colour, count = 22, kind = "spark") {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind,
      x, y,
      vx: (rng() - 0.5) * 420,
      vy: -rng() * 320 - 40,
      size: kind === "confetti" ? 8 + rng() * 9 : 2.5 + rng() * 4,
      rot: rng() * 3.14,
      life: 0.9 + rng() * 0.9,
      colour,
    });
  }
}

function confettiRain() {
  const colours = ["#e8483f", "#ffd60a", "#37c978", "#4dd8ff", "#c77dff", "#ff8fab"];
  for (let i = 0; i < 160; i++) {
    state.particles.push({
      kind: "confetti",
      x: rng() * 1280,
      y: -30 - rng() * 260,
      vx: (rng() - 0.5) * 90,
      vy: 120 + rng() * 170,
      size: 8 + rng() * 10,
      rot: rng() * 3.14,
      life: 3.4,
      colour: colours[i % colours.length],
    });
  }
}

function handleEvents(events) {
  for (const event of events) {
    const kart = event.kart;
    if (event.type === "itemBox" && kart.isPlayer) audio.itemBox();
    if (event.type === "itemReady" && kart.isPlayer) {
      banner(ITEMS[event.item].label.toUpperCase() + "!", ITEMS[event.item].blurb + " — SPACE to use", ITEMS[event.item].colour, 1.8);
    }
    if (event.type === "boost" && kart.isPlayer) { audio.boost(); burst(640, 620, "#ffb703", 26); }
    if (event.type === "driftBoost" && kart.isPlayer) { audio.driftBoost(); banner("DRIFT BOOST!", "", "#4dd8ff", 1.1); }
    if (event.type === "shield" && kart.isPlayer) audio.shield();
    if (event.type === "pepperDrop" && kart.isPlayer) audio.pepper();
    if (event.type === "magnet" && kart.isPlayer) { audio.boost(); banner("TIDE MAGNET!", "The current pulls you to the kart ahead", "#c77dff", 1.8); }
    if (event.type === "spin") {
      if (kart.isPlayer) { audio.spin(); banner("PEPPERED!", "One spin — then you're safe. Go!", "#ff8fab", 1.7); }
      else if (kart.place <= 3) banner(`${kart.racer.driver} SPUN OUT!`, "The pepper popper does its work", "#ff8fab", 1.5);
    }
    if (event.type === "shieldPop" && kart.isPlayer) { audio.shield(); banner("BUBBLE POPPED!", "The shield took the hit for you", "#4dd8ff", 1.6); }
    if (event.type === "lap" && kart.isPlayer && state.phase === "racing") {
      const lapTime = state.raceTime - state.lapStart;
      if (event.lap > 2 && (!state.bestLap || lapTime < state.bestLap)) state.bestLap = lapTime;
      state.lapStart = state.raceTime;
      if (event.lap === RACE.laps) { audio.lap(true); banner("FINAL LAP!", "🌊 The Tidal Surge is running — the Tidepool Cut pulls harder now", "#ff8fab", 2.4); }
      else if (event.lap > 1 && event.lap < RACE.laps) { audio.lap(false); banner(`LAP ${event.lap}`, "", "#4dd8ff", 1.4); }
    }
    if (event.type === "finish") {
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) {
        state.phase = "finished";
        state.finishedAt = state.time;
        audio.fanfare();
        audio.silence();
        if (kart.place === 1) confettiRain();
      }
    }
  }
}

// Karts are solid: a gentle shove apart and a speed trade, never a wall.
function bumpKarts() {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i];
      const b = state.karts[j];
      const dz = Math.abs(a.z - b.z);
      const dl = Math.abs(a.lane - b.lane);
      if (dz < RACE.segmentLength * 0.9 && dl < 0.42 && a.spin <= 0 && b.spin <= 0) {
        const push = (0.42 - dl) * 0.5 * Math.sign(a.lane - b.lane || 1);
        a.lane = clamp(a.lane + push, -1.85, 1.85);
        b.lane = clamp(b.lane - push, -1.85, 1.85);
        const faster = a.speed > b.speed ? a : b;
        const slower = faster === a ? b : a;
        slower.speed = Math.min(RACE.topSpeed, slower.speed + 900);
        faster.speed = Math.max(slower.speed - 400, faster.speed - 1100);
        a.bump = Math.max(a.bump, 0.5);
        b.bump = Math.max(b.bump, 0.5);
      }
    }
  }
}

// Wake Draft: tuck in right behind a rival and the reef water they churn
// up pulls you along. The HUD meter fills while you hold the wake; full
// meter spends itself as a boost. Gaps to the karts ahead/behind are
// tracked here too, in seconds at current speed, for the HUD readout.
function updateWake(dt) {
  const player = state.player;
  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  const at = sorted.indexOf(player);
  const pace = Math.max(player.speed, RACE.topSpeed * 0.35);
  player.gapAhead = at > 0 ? (sorted[at - 1].z - player.z) / pace : null;
  player.gapBehind = at < sorted.length - 1 ? (player.z - sorted[at + 1].z) / pace : null;

  let target = null;
  for (const kart of state.karts) {
    if (kart.isPlayer || kart.spin > 0) continue;
    const dz = kart.z - player.z;
    if (dz > RACE.segmentLength * 1.2 && dz < RACE.segmentLength * 7 &&
        Math.abs(kart.lane - player.lane) < 0.38) {
      if (!target || dz < target.z - player.z) target = kart;
    }
  }
  player.wakeTarget = target;
  if (target && player.speed > RACE.topSpeed * 0.5 && player.spin <= 0) {
    player.wakeCharge = Math.min(1, player.wakeCharge + dt / 1.4);
    if (rng() < 0.6) burst(640 + (rng() - 0.5) * 200, 690, "#b8f1ff", 2);
    if (player.wakeCharge >= 1) {
      player.wakeCharge = 0;
      player.boost = Math.max(player.boost, 0.85);
      audio.boost();
      banner("🌊 WAKE DRAFT!", "The reef wake throws you past — go!", "#4dd8ff", 1.5);
      burst(640, 640, "#4dd8ff", 30);
    }
  } else {
    player.wakeCharge = Math.max(0, player.wakeCharge - dt / 2.2);
  }
}

function rivalItemBrain(kart, dt, events) {
  if (!kart.item || kart.spin > 0) return;
  kart.aiItemTimer -= dt;
  if (kart.aiItemTimer > 0) return;
  kart.aiItemTimer = 1.2 + rng() * 2.4;
  const eager = rng() < kart.racer.temper;
  const playerNear = Math.abs(raceProgress(kart, state.track) - raceProgress(state.player, state.track)) < state.track.length * 0.05;
  if (eager || playerNear || kart.item === "bubble") {
    useItem(kart, state.karts, state.track, state.hazards, events);
  }
}

function update(dt) {
  state.time += dt;
  const events = [];
  input.poll();
  const player = state.player;

  if (state.phase === "title") {
    if (input.anyPressed || input.consumeItem()) {
      audio.unlock();
      audio.startMusic();
      state.phase = "grid";
      state.gridTimer = 1.6;
      input.anyPressed = false;
    }
  } else if (state.phase === "grid") {
    state.gridTimer -= dt;
    if (state.gridTimer <= 0) { state.phase = "countdown"; state.countdown = 3.6; state.countStep = 4; }
  } else if (state.phase === "countdown") {
    state.countdown -= dt;
    const step = Math.ceil(state.countdown);
    if (step !== state.countStep && step >= 1 && step <= 3) { state.countStep = step; audio.countBeep(false); }
    if (state.countdown <= 0) {
      state.phase = "racing";
      state.raceTime = 0;
      state.lapStart = 0;
      audio.countBeep(true);
      banner("GO!", "First to the arch after 3 laps wins", "#37c978", 1.6);
    }
    // Revving on the grid: a little bounce, no movement yet.
    for (const kart of state.karts) kart.wobble += dt * (input.throttle && kart.isPlayer ? 22 : 6);
  } else if (state.phase === "racing" || state.phase === "finished") {
    state.raceTime += dt;
    const playerInput = state.phase === "finished"
      ? { throttle: true, brake: false, steer: clamp(-player.lane, -1, 1), drift: false }
      : input;
    driveKart(player, playerInput, dt, state.track, events);
    if (state.phase === "racing" && input.consumeItem()) {
      if (!spendBoostCharge(player, events)) useItem(player, state.karts, state.track, state.hazards, events);
    }
    for (const kart of state.karts) {
      if (kart.isPlayer) continue;
      driveKart(kart, rivalInput(kart, dt, state.track, player, rng), dt, state.track, events);
      rivalItemBrain(kart, dt, events);
    }
    bumpKarts();
    if (state.phase === "racing") updateWake(dt);
    for (const kart of state.karts) collectItemBoxes(kart, state.track, dt, rng, events);
    state.hazards = updateHazards(state.hazards, state.karts, dt, events);
    updatePlaces(state.karts, state.track);

    if (player.magnetTime > 0 && player.magnetTarget) {
      player.magnetTime -= dt;
      player.lane += clamp(player.magnetTarget.lane - player.lane, -1, 1) * dt * 1.6;
    }
    const seg = segmentAt(state.track, player.z);
    state.skyOffset += seg.curve * (player.speed / RACE.topSpeed) * dt * 26;
    if (player.onShortcut && !state.shortcutBannerShown) {
      state.shortcutBannerShown = true;
      banner("TIDEPOOL CUT!", "You found the shortcut — ride the tide!", "#ffd60a", 2.2);
      audio.itemBox();
    }
    if (player.tidalSurge && !state.surgeBannerShown) {
      state.surgeBannerShown = true;
      banner("🌊 TIDAL SURGE!", "Final-lap tide — the Cut carries you faster!", "#4dd8ff", 2.2);
      audio.boost();
      burst(640, 660, "#4dd8ff", 34);
    }
    if (player.drifting && Math.abs(player.drift) > 0.55 && rng() < 0.5) {
      burst(640 + (rng() - 0.5) * 260, 668, "#ffb703", 3);
    }
    audio.engine(player.speed / RACE.topSpeed, player.boost > 0);

    if (state.phase === "finished" && state.time - state.finishedAt > 1.2 &&
        (input.anyPressed || input.consumeItem())) {
      const keepTime = state.time;
      state = freshRace();
      state.time = keepTime;
      state.phase = "grid";
      state.gridTimer = 1.2;
      input.anyPressed = false;
      audio.startMusic();
    }
  }

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === "confetti" ? 130 : 620) * dt;
    p.rot += dt * 4;
    p.life -= dt * (p.kind === "confetti" ? 0.32 : 1);
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < 780);
  handleEvents(events);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  if (!shotMode) update(dt);
  else state.time += dt * 0.25; // gentle idle motion behind a staged shot
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for play-testing: the whole race state, readable from the console.
window.marmaladeReef = { get state() { return state; }, freshRace };
