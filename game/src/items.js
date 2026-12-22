// items.js — the comeback engine: glowing item boxes across the road, a
// roulette that favours whoever is losing, and five items that each read
// before they hit: comet, bubble, pepper, magnet, triple comet.

import { ITEMS, ITEM_TABLE, RACE } from "./config.js";
import { rngPick, overlap } from "./random.js";
import { segmentAt } from "./track.js";
import { spinKart, raceProgress } from "./karts.js";

export function rollItem(kart, rng) {
  const table = ITEM_TABLE[Math.min(ITEM_TABLE.length - 1, Math.max(0, kart.place - 1))];
  return rngPick(rng, table);
}

// Check the segment a kart is on for an item box it can collect.
export function collectItemBoxes(kart, track, dt, rng, events) {
  const seg = segmentAt(track, kart.z);
  for (const box of seg.itemBoxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    if (!kart.item && kart.itemRolling <= 0 && overlap(kart.lane, 0.34, box.lane, 0.3)) {
      box.taken = RACE.itemBoxRespawn;
      kart.itemRolling = 0.85;
      kart.pendingItem = rollItem(kart, rng);
      events.push({ type: "itemBox", kart });
    }
  }
  if (kart.itemRolling > 0) {
    kart.itemRolling -= dt;
    if (kart.itemRolling <= 0 && kart.pendingItem) {
      kart.item = kart.pendingItem;
      kart.pendingItem = null;
      events.push({ type: "itemReady", kart, item: kart.item });
    }
  }
}

export function useItem(kart, karts, track, hazards, events) {
  if (!kart.item || kart.spin > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === "comet") {
    kart.boost = Math.max(kart.boost, 1.5);
    events.push({ type: "boost", kart, item });
  } else if (item === "triple") {
    kart.boostCharges = 3;
    kart.boost = Math.max(kart.boost, 1.4);
    kart.boostCharges -= 1;
    events.push({ type: "boost", kart, item });
  } else if (item === "bubble") {
    kart.shield = RACE.shieldTime;
    events.push({ type: "shield", kart, item });
  } else if (item === "pepper") {
    hazards.push({
      z: kart.z - RACE.segmentLength * 1.2,
      lane: kart.lane,
      owner: kart,
      life: 22,
      armed: 0.6,
    });
    events.push({ type: "pepperDrop", kart, item });
  } else if (item === "magnet") {
    // The tide pulls you toward the kart ahead: speed plus a tow line.
    const ahead = karts
      .filter((k) => k !== kart && raceProgress(k, track) > raceProgress(kart, track))
      .sort((a, b) => raceProgress(a, track) - raceProgress(b, track))[0];
    kart.boost = Math.max(kart.boost, ahead ? 2.3 : 1.4);
    kart.magnetTarget = ahead || null;
    kart.magnetTime = ahead ? 2.3 : 0;
    events.push({ type: "magnet", kart, item, target: ahead });
  }
  return true;
}

// Triple-comet charges: tap again while boosting to spend the next one.
export function spendBoostCharge(kart, events) {
  if (kart.boostCharges > 0 && kart.boost <= 0.25) {
    kart.boostCharges -= 1;
    kart.boost = 1.4;
    events.push({ type: "boost", kart, item: "triple" });
    return true;
  }
  return false;
}

export function updateHazards(hazards, karts, dt, events) {
  for (const hazard of hazards) {
    hazard.life -= dt;
    if (hazard.armed > 0) hazard.armed -= dt;
    if (hazard.life <= 0 || hazard.armed > 0) continue;
    for (const kart of karts) {
      if (kart === hazard.owner && hazard.life > 20.5) continue;
      const dz = Math.abs(kart.z - hazard.z);
      if (dz < RACE.segmentLength * 0.55 && overlap(kart.lane, 0.36, hazard.lane, 0.3)) {
        if (spinKart(kart, events, "pepper")) hazard.life = 0;
        else if (kart.shield <= 0) hazard.life = 0;
        break;
      }
    }
  }
  return hazards.filter((h) => h.life > 0);
}

export function itemLabel(item) {
  return item ? ITEMS[item].label : "";
}

export function itemIcon(item) {
  return item ? ITEMS[item].icon : "?";
}
