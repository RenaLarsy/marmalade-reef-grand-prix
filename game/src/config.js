// config.js — every tuning knob for Marmalade Reef Grand Prix in one place:
// the eight racers, the comeback items, and how a kart feels to drive.

export const RACE = {
  laps: 3,
  racers: 8,
  segmentLength: 200,      // world units per road segment
  roadHalfWidth: 2100,     // world units from centre line to rumble strip
  cameraHeight: 1150,
  cameraDepth: 0.84,
  drawDistance: 90,        // segments drawn ahead of the player
  fogDensity: 5,
  topSpeed: 9800,         // world units per second, flat out
  accel: 4300,
  brake: 9800,
  coastDrag: 2100,
  offRoadDrag: 7200,
  offRoadTopSpeed: 3600,
  steerRate: 2.35,         // lanes per second at full lock
  centrifugal: 0.31,       // how hard a curve throws you to the outside
  driftBoostTime: 1.15,    // seconds of boost from a full drift charge
  driftChargeRate: 0.85,   // charge per second while drifting in a curve
  boostSpeed: 12900,
  spinTime: 1.05,          // a hit spins you exactly once, then you are safe
  shieldTime: 9,
  itemBoxRespawn: 7,
};

// Eight distinct karts: name, body colour, suit colour, and a driving style.
// skill bends top speed and cornering; temper bends how eagerly they use items.
export const RACERS = [
  { name: "YOU",     driver: "Pip",    body: "#ffcf3f", suit: "#e8483f", skill: 1.0,   temper: 0.5 },
  { name: "Mango",   driver: "Mango",  body: "#ff8a2a", suit: "#7a2d8f", skill: 0.985, temper: 0.8 },
  { name: "Lagoon",  driver: "Nixie",  body: "#22b8cf", suit: "#12456e", skill: 0.995, temper: 0.55 },
  { name: "Coral",   driver: "Cora",   body: "#ff5d73", suit: "#fff1d6", skill: 0.975, temper: 0.9 },
  { name: "Palm",    driver: "Paco",   body: "#37c978", suit: "#f4e04d", skill: 0.965, temper: 0.45 },
  { name: "Dusk",    driver: "Vesper", body: "#6c5ce7", suit: "#ffd6ff", skill: 1.0,   temper: 0.7 },
  { name: "Shell",   driver: "Shelly", body: "#f6e7c8", suit: "#d1603d", skill: 0.955, temper: 0.35 },
  { name: "Reef",    driver: "Rocco",  body: "#2d6cdf", suit: "#ffb703", skill: 0.99,  temper: 0.65 },
];

// Items read at a glance: one shape, one colour, one job. The further back
// you are, the stronger the roll — that is the comeback engine of the race.
export const ITEMS = {
  comet:  { label: "Comet Boost",   icon: "★", colour: "#ffb703", blurb: "A burst of starfire speed" },
  bubble: { label: "Bubble Shield", icon: "◉", colour: "#4dd8ff", blurb: "Blocks one hit, pops with a splash" },
  pepper: { label: "Pepper Popper", icon: "✸", colour: "#ff4d4d", blurb: "Drop it behind you; it spins a rival once" },
  magnet: { label: "Tide Magnet",   icon: "⚡", colour: "#c77dff", blurb: "Pulls you toward the kart ahead" },
  triple: { label: "Triple Comet",  icon: "★★★", colour: "#ffd60a", blurb: "Three boosts, only for the far behind" },
};

// Position-weighted item table: index 0 is leading, index 7 is last.
export const ITEM_TABLE = [
  ["pepper", "bubble", "pepper", "bubble", "comet"],
  ["pepper", "bubble", "comet", "pepper", "bubble"],
  ["comet", "pepper", "bubble", "magnet", "comet"],
  ["comet", "magnet", "pepper", "comet", "bubble"],
  ["magnet", "comet", "comet", "pepper", "magnet"],
  ["magnet", "comet", "triple", "magnet", "comet"],
  ["triple", "magnet", "comet", "triple", "magnet"],
  ["triple", "triple", "magnet", "comet", "triple"],
];

export const PALETTE = {
  skyTop: "#2b4a8f",
  skyMid: "#e86a92",
  skyLow: "#ffb36b",
  sun: "#ffe9a8",
  sea: "#1b7f9e",
  seaLight: "#35b6c9",
  sand: "#f2d492",
  sandDark: "#e0b96e",
  grass: "#3fae6a",
  grassDark: "#2f8f57",
  road: "#4a4e69",
  roadDark: "#42465e",
  rumbleA: "#f8f4ec",
  rumbleB: "#e8483f",
  lane: "#ffe9a8",
  ink: "#221c35",
  paper: "#fff7e8",
};

export const CONTROLS_TEXT =
  "↑ / W drive · ↓ / S brake · ← → / A D steer · SHIFT drift · SPACE use item · mouse: hold to drive, move to steer, click for item";
