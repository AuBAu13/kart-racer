// AI drivers: each follows the racing line (a point ahead on the centreline
// plus its own lateral lane), steers toward it, drifts through sharp
// corners, rubber-bands gently toward the player, and fires items when the
// moment looks right. Skill differences come from the racer table.

import { clamp, wrapAngle } from './config.js';
import { useItem } from './items.js';

export function initAI(kart, index) {
  // Spread the AI across the track width so they do not all queue up.
  kart.lane = [-52, 52, -24, 24, -64, 64, 0][index % 7];
  kart.itemTimer = 1 + Math.random() * 3;
  kart.driftHold = 0;
}

export function updateAI(kart, player, track, itemState, dt, events) {
  if (kart.finished) return { throttle: 0, steer: 0, drift: false };

  // Gentle rubber-banding: a kart far behind the player gets a little more
  // top speed, one far ahead gets a little less. Capped so it never feels
  // like the race is scripted.
  const gap = player.raceProgress - kart.raceProgress;
  kart.topSpeedFactor = clamp(1 + gap / 9000, 0.93, 1.06) * kart.skill;

  // Aim at a point ahead on the centreline, offset into this kart's lane.
  const lookahead = 150 + Math.abs(kart.speed) * 0.5;
  const target = track.pointAt(kart.s + lookahead);
  const px = -Math.sin(target.angle);
  const py = Math.cos(target.angle);
  const tx = target.x + px * kart.lane;
  const ty = target.y + py * kart.lane;
  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  const steer = clamp(diff * 2.4, -1, 1);

  // Brake (or ease off) for a sharp turn at speed; otherwise full throttle.
  let throttle = 1;
  if (Math.abs(diff) > 0.7 && Math.abs(kart.speed) > 300) throttle = 0.25;
  else if (Math.abs(diff) > 1.1) throttle = -0.4;

  // Drift through sharp corners, then release for the mini-boost.
  let drift = false;
  if (kart.driftHold > 0) {
    kart.driftHold -= dt;
    drift = Math.abs(diff) > 0.25;
  } else if (Math.abs(diff) > 0.6 && Math.abs(kart.speed) > 260) {
    drift = true;
    kart.driftHold = 0.5 + Math.random() * 0.5;
  }

  // Use an item now and then when it makes sense.
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) {
    kart.itemTimer = 2 + Math.random() * 4;
    const useIt =
      kart.item === 'boost' ||
      kart.item === 'bubble' ||
      (kart.item === 'shell' && Math.abs(wrapAngle(Math.atan2(player.y - kart.y, player.x - kart.x) - kart.angle)) < 0.6) ||
      (kart.item === 'slick' && gap < -150) ||
      Math.random() < 0.3;
    if (useIt) useItem(itemState, kart, events);
  }

  return { throttle, steer, drift };
}
