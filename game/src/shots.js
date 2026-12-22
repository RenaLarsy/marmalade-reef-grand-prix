// shots.js — deterministic screenshot presets (?shot=grid|drift|item|finish).
// Each one stages a real race state through the same update code the game
// uses, so the four screenshots are honest renders of the shipped game:
// the grid under the arch, a drift boost, an item comeback, and the finish.

import { RACE } from "./config.js";
import { updatePlaces } from "./karts.js";

function placeKart(kart, track, lap, fraction, lane, speedPct) {
  kart.lap = lap;
  kart.z = (lap - 1) * track.length + fraction * track.length;
  kart.lane = lane;
  kart.speed = RACE.topSpeed * speedPct;
  kart.finished = false;
}

export function applyShotPreset(state, name) {
  const { track, karts, player } = state;
  const rivals = karts.filter((k) => !k.isPlayer);

  if (name === "grid") {
    // Cover: eight karts on the grid under the finish arch, item boxes
    // glowing up the harbour straight, lap counter at 1/3.
    state.phase = "grid";
    state.raceTime = 0;
    player.item = null;
    updatePlaces(karts, track);
    return true;
  }

  if (name === "drift") {
    // Mid-race in the Palm S-Bends: full drift charge, sparks flying,
    // a comet in the item slot and rivals to hunt down.
    state.phase = "racing";
    state.raceTime = 47.32;
    placeKart(player, track, 2, 0.205, -0.28, 0.94);
    player.drifting = true;
    player.drift = 0.92;
    player.steerVisual = 0.85;
    player.item = "comet";
    const spots = [
      [0.222, 0.42], [0.231, -0.48], [0.216, 0.7], [0.198, -0.78],
      [0.192, 0.55], [0.186, -0.35], [0.238, 0.08],
    ];
    rivals.forEach((kart, i) => placeKart(kart, track, 2, spots[i][0], spots[i][1], 0.9));
    updatePlaces(karts, track);
    // Stage the Wake Draft readout honestly: charge part-full, gaps live.
    player.wakeCharge = 0.72;
    player.wakeTarget = rivals[2];
    player.gapAhead = 0.4;
    player.gapBehind = 0.6;
    state.banner = { text: "DRIFT BOOST!", sub: "Charge the bend, release on the straight — or ride a wake", until: state.time + 999, colour: "#4dd8ff" };
    return true;
  }

  if (name === "item") {
    // The comeback: last place rolls a triple comet, bubble shield up,
    // pepper popper dropped behind, item boxes across the causeway.
    state.phase = "racing";
    state.raceTime = 83.17;
    placeKart(player, track, 2, 0.615, 0.1, 1.08);
    player.item = "triple";
    player.shield = 6;
    player.boost = 1.2;
    player.boostCharges = 2;
    const spots = [
      [0.634, -0.42], [0.643, 0.38], [0.652, -0.08], [0.66, 0.58],
      [0.63, 0.72], [0.668, -0.55], [0.626, -0.68],
    ];
    rivals.forEach((kart, i) => placeKart(kart, track, 2, spots[i][0], spots[i][1], 0.92));
    rivals[5].spin = 0.55; // a pepper just landed: exactly one spin
    state.hazards.push({ z: player.z - RACE.segmentLength * 2.4, lane: -0.35, owner: player, life: 20, armed: 0 });
    updatePlaces(karts, track);
    state.banner = { text: "TRIPLE COMET!", sub: "Last place rolls the best items — comeback time", until: state.time + 999, colour: "#ffd60a" };
    return true;
  }

  if (name === "finish") {
    // Over the line first: the podium board, confetti in the air, the
    // pack still racing behind — the moment the whole Grand Prix is for.
    state.phase = "finished";
    state.raceTime = 118.44;
    state.bestLap = 38.21;
    state.finishedAt = state.time;
    placeKart(player, track, 3, 0.992, 0, 1.02);
    player.finished = true;
    player.finishTime = 118.44;
    player.boost = 0.8;
    player.item = "bubble";
    const spots = [
      [0.978, -0.5], [0.972, 0.45], [0.966, -0.15], [0.958, 0.7],
      [0.95, -0.75], [0.942, 0.2], [0.934, -0.4],
    ];
    rivals.forEach((kart, i) => placeKart(kart, track, 3, spots[i][0], spots[i][1], 0.95));
    updatePlaces(karts, track);
    state.banner = null;
    const colours = ["#e8483f", "#ffd60a", "#37c978", "#4dd8ff", "#c77dff", "#ff8fab"];
    for (let i = 0; i < 130; i++) {
      state.particles.push({
        kind: "confetti",
        x: (i * 97) % 1280,
        y: (i * 61) % 430,
        vx: ((i * 37) % 60) - 30,
        vy: 40 + (i * 53) % 90,
        size: 8 + (i % 5) * 2.4,
        rot: (i * 0.7) % 3.14,
        life: 2.5,
        colour: colours[i % colours.length],
      });
    }
    return true;
  }

  return false;
}
