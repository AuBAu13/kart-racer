// Items: floating item boxes on the track, the four pickups, and the
// projectiles and slicks they create. Boxes respawn a few seconds after
// being taken. Leaders roll weaker items, backmarkers roll stronger ones.

import { ITEM_DEFS, PHYSICS } from './config.js';
import { spinKart } from './kart.js';

export function createItemState(track) {
  return {
    boxes: track.itemBoxSpots.map((spot, i) => ({
      x: spot.x,
      y: spot.y,
      s: spot.s,
      active: true,
      timer: 0,
      phase: (i * 1.7) % (Math.PI * 2),
    })),
    shells: [],
    slicks: [],
  };
}

// Weighted roll by race position (1 = leader).
export function rollItem(position) {
  const r = Math.random();
  if (position <= 2) {
    if (r < 0.45) return 'slick';
    if (r < 0.75) return 'shell';
    if (r < 0.9) return 'boost';
    return 'bubble';
  }
  if (position <= 4) {
    if (r < 0.35) return 'shell';
    if (r < 0.6) return 'boost';
    if (r < 0.8) return 'slick';
    return 'bubble';
  }
  if (r < 0.4) return 'boost';
  if (r < 0.65) return 'shell';
  if (r < 0.85) return 'bubble';
  return 'slick';
}

export function useItem(state, kart, events) {
  if (!kart.item || kart.spin > 0 || kart.finished) return;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kart.boostTime = PHYSICS.rocketBoostTime;
    events.push({ type: 'itemboost', kart });
  } else if (kind === 'shell') {
    state.shells.push({
      x: kart.x + Math.cos(kart.angle) * 34,
      y: kart.y + Math.sin(kart.angle) * 34,
      angle: kart.angle,
      speed: Math.max(kart.speed, 300) + 320,
      owner: kart,
      life: 3,
    });
    events.push({ type: 'shellfire', kart });
  } else if (kind === 'slick') {
    state.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 30,
      y: kart.y - Math.sin(kart.angle) * 30,
      life: 12,
    });
    events.push({ type: 'slickdrop', kart });
  } else if (kind === 'bubble') {
    kart.shield = true;
    events.push({ type: 'bubble', kart });
  }
}

export function updateItems(state, karts, positions, dt, events) {
  // Boxes: spin, respawn, and hand out items on touch.
  for (const box of state.boxes) {
    box.phase += dt * 2.4;
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < 36 * 36) {
        kart.item = rollItem(positions.get(kart) ?? 8);
        box.active = false;
        box.timer = 5;
        events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }

  // Shells fly straight ahead and spin the first other kart they touch.
  for (let i = state.shells.length - 1; i >= 0; i--) {
    const sh = state.shells[i];
    sh.life -= dt;
    sh.x += Math.cos(sh.angle) * sh.speed * dt;
    sh.y += Math.sin(sh.angle) * sh.speed * dt;
    let dead = sh.life <= 0;
    if (!dead) {
      for (const kart of karts) {
        if (kart === sh.owner || kart.finished) continue;
        const dx = kart.x - sh.x;
        const dy = kart.y - sh.y;
        if (dx * dx + dy * dy < 30 * 30) {
          const outcome = spinKart(kart);
          events.push({ type: 'shellhit', kart, outcome, x: sh.x, y: sh.y });
          dead = true;
          break;
        }
      }
    }
    if (dead) state.shells.splice(i, 1);
  }

  // Slicks sit on the track and spin karts that drive over them.
  for (let i = state.slicks.length - 1; i >= 0; i--) {
    const sl = state.slicks[i];
    sl.life -= dt;
    if (sl.life <= 0) {
      state.slicks.splice(i, 1);
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.spin > 0) continue;
      const dx = kart.x - sl.x;
      const dy = kart.y - sl.y;
      if (dx * dx + dy * dy < 30 * 30) {
        const outcome = spinKart(kart);
        events.push({ type: 'slickhit', kart, outcome, x: sl.x, y: sl.y });
        state.slicks.splice(i, 1);
        break;
      }
    }
  }
}

export { ITEM_DEFS };
