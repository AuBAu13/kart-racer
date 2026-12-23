// Kart physics: arcade acceleration and steering, drifting with spark
// charge and a mini-boost on release, off-road slowdown, soft wall
// constraint against the centreline, and checkpoint-based lap counting so
// cutting across the grass can never count as a lap.

import { PHYSICS, RACE, TRACK, clamp, wrapAngle } from './config.js';

export function createKart(racer, x, y, angle) {
  return {
    name: racer.name,
    color: racer.color,
    number: racer.number,
    isPlayer: racer.isPlayer,
    skill: racer.skill,
    x,
    y,
    angle,
    speed: 0,
    // Drifting.
    drifting: false,
    driftCharge: 0,
    driftCooldown: 0,
    driftDir: 0,
    // Boosts.
    boostTime: 0,
    miniBoostTime: 0,
    // Hit by a shell or slick.
    spin: 0,
    spinAngle: 0,
    // Items.
    item: null,
    shield: false,
    // Race progress.
    s: 0,
    prevS: 0,
    raceProgress: 0,
    lapsCompleted: 0,
    checkpointLap: 0,
    checkpointsHit: 0,
    finished: false,
    finishTime: 0,
    // Per-kart tuning set by the AI (rubber-banding) or 1 for the player.
    topSpeedFactor: 1,
    lane: 0,
    offroad: false,
    boostPadCooldown: 0,
    wallCooldown: 0,
    smokeTimer: 0,
  };
}

// Grid slot i (0 = pole) behind the start line: two karts per row.
export function gridSpot(track, i) {
  const row = Math.floor(i / 2);
  const side = i % 2 === 0 ? -1 : 1;
  const s = track.length - 60 - row * 85;
  const p = track.pointAt(s);
  const px = -Math.sin(p.angle);
  const py = Math.cos(p.angle);
  return {
    x: p.x + px * side * 48,
    y: p.y + py * side * 48,
    angle: p.angle,
    s,
  };
}

// controls: { throttle: -1..1, steer: -1..1, drift: boolean }
// events: array that receives plain objects the game turns into sounds,
// banners and particles.
export function updateKart(k, controls, dt, track, events) {
  if (k.finished) {
    // A finished kart cruises gently to a stop past the line.
    k.speed = Math.max(0, k.speed - 260 * dt);
    k.x += Math.cos(k.angle) * k.speed * dt;
    k.y += Math.sin(k.angle) * k.speed * dt;
    return;
  }

  const L = track.length;
  const nearest = track.nearest(k.x, k.y);
  k.offroad = nearest.dist > track.halfWidth;

  // --- Spinning (hit by a shell or a slick): no control for a moment. ---
  if (k.spin > 0) {
    k.spin -= dt;
    k.spinAngle += (Math.PI * 2 * dt) / PHYSICS.spinTime;
    k.speed *= Math.max(0, 1 - 1.4 * dt);
    k.x += Math.cos(k.angle) * k.speed * dt;
    k.y += Math.sin(k.angle) * k.speed * dt;
    if (k.spin <= 0) k.spinAngle = 0;
    updateProgress(k, nearest, L, events);
    return;
  }

  // --- Boosts. ---
  if (k.boostTime > 0) k.boostTime -= dt;
  if (k.miniBoostTime > 0) k.miniBoostTime -= dt;
  if (k.driftCooldown > 0) k.driftCooldown -= dt;
  if (k.wallCooldown > 0) k.wallCooldown -= dt;
  if (k.boostPadCooldown > 0) k.boostPadCooldown -= dt;

  let topSpeed = PHYSICS.topSpeed * k.topSpeedFactor;
  if (k.boostTime > 0) topSpeed = PHYSICS.rocketBoostSpeed;
  else if (k.miniBoostTime > 0) topSpeed = PHYSICS.miniBoostSpeed;
  if (k.offroad) topSpeed = Math.min(topSpeed, PHYSICS.offroadTopSpeed);

  // --- Throttle and drag. ---
  if (controls.throttle > 0) {
    k.speed += PHYSICS.accel * controls.throttle * dt;
  } else if (controls.throttle < 0) {
    if (k.speed > 20) k.speed -= PHYSICS.brake * dt;
    else k.speed += PHYSICS.accel * 0.55 * controls.throttle * dt;
  }
  k.speed -= k.speed * (PHYSICS.drag + (k.offroad ? PHYSICS.offroadDrag : 0)) * dt;
  if (k.speed > topSpeed) k.speed = Math.max(topSpeed, k.speed - 900 * dt);
  if (k.speed < -PHYSICS.reverseMax) k.speed = -PHYSICS.reverseMax;

  // --- Steering, sharper while drifting. ---
  const speedFactor = clamp(Math.abs(k.speed) / 210, 0, 1);
  const steerRate = k.drifting ? PHYSICS.driftSteerRate : PHYSICS.steerRate;
  const dir = k.speed >= 0 ? 1 : -1;
  k.angle += controls.steer * steerRate * speedFactor * dir * dt;
  k.angle = wrapAngle(k.angle);

  // --- Drifting: hold to charge sparks, release for a mini-boost. ---
  const wantDrift =
    controls.drift && Math.abs(k.speed) > PHYSICS.driftMinSpeed && k.driftCooldown <= 0;
  if (wantDrift && !k.drifting) {
    k.drifting = true;
    k.driftCharge = 0;
    k.driftDir = controls.steer !== 0 ? Math.sign(controls.steer) : 1;
  }
  if (k.drifting) {
    if (!wantDrift) {
      k.drifting = false;
      k.driftCooldown = 0.25;
      if (k.driftCharge >= PHYSICS.driftChargeForBoost) {
        k.miniBoostTime = PHYSICS.miniBoostTime;
        events.push({ type: 'miniboost', kart: k });
      }
      k.driftCharge = 0;
    } else {
      k.driftCharge += dt;
      // Drift scrubs a little speed but lets the kart rotate harder.
      k.speed *= Math.max(0, 1 - 0.06 * dt);
      k.smokeTimer -= dt;
      if (k.smokeTimer <= 0) {
        k.smokeTimer = 0.05;
        const bx = k.x - Math.cos(k.angle) * 16;
        const by = k.y - Math.sin(k.angle) * 16;
        events.push({
          type: 'smoke',
          x: bx,
          y: by,
          color: k.driftCharge >= PHYSICS.driftChargeForBoost ? '#ffd23f' : '#cfd8dc',
        });
      }
    }
  }

  // --- Move. ---
  k.x += Math.cos(k.angle) * k.speed * dt;
  k.y += Math.sin(k.angle) * k.speed * dt;

  // --- Soft wall: never let a kart leave the track corridor. The position
  // is clamped every frame, but the speed penalty and the steering nudge
  // only fire when the kart is actually driving INTO the wall (its heading
  // has an outward component). A kart sliding along the wall is just
  // clamped, so it keeps its speed and can steer back onto the track
  // instead of grinding to a halt against the barrier.
  const after = track.nearest(k.x, k.y);
  const limit = after.onShortcut ? track.shortcut.halfWidth + 26 : track.halfWidth + 26;
  if (after.dist > limit) {
    const dx = after.x - k.x;
    const dy = after.y - k.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = after.dist - limit;
    k.x += (dx / d) * push;
    k.y += (dy / d) * push;
    // Outward direction: from the centreline to the kart.
    const ox = -dx / d;
    const oy = -dy / d;
    const outwardDot = Math.cos(k.angle) * ox + Math.sin(k.angle) * oy;
    if (outwardDot > 0.2 && k.wallCooldown <= 0) {
      k.speed *= 0.7;
      k.wallCooldown = 0.25;
      // Nudge the heading back toward the racing line, in the direction of
      // travel, so the kart slides along the wall and rejoins.
      let tangent = after.angle;
      if (Math.cos(k.angle) * Math.cos(tangent) + Math.sin(k.angle) * Math.sin(tangent) < 0) {
        tangent += Math.PI;
      }
      k.angle += wrapAngle(tangent - k.angle) * 0.35;
      events.push({ type: 'bump', kart: k });
    }
  }

  // --- Boost pads. ---
  if (k.boostPadCooldown <= 0) {
    for (const pad of track.boostPads) {
      const dx = k.x - pad.x;
      const dy = k.y - pad.y;
      if (dx * dx + dy * dy < 70 * 70) {
        k.boostTime = PHYSICS.rocketBoostTime;
        k.boostPadCooldown = 2;
        events.push({ type: 'padboost', kart: k, x: pad.x, y: pad.y });
        break;
      }
    }
  }

  updateProgress(k, after, L, events);
}

function updateProgress(k, nearest, L, events) {
  const s = nearest.s;
  let delta = s - k.prevS;
  if (delta > L / 2) delta -= L;
  if (delta < -L / 2) delta += L;
  k.prevS = s;
  k.s = s;
  k.raceProgress += delta;

  // Checkpoints of the current lap, in order.
  const total = TRACK.checkpointFractions.length;
  if (k.checkpointsHit < total) {
    const target = k.checkpointLap * L + TRACK.checkpointFractions[k.checkpointsHit] * L;
    if (k.raceProgress >= target) {
      k.checkpointsHit++;
    }
  }

  // Crossing the start line.
  const lapLine = (k.lapsCompleted + 1) * L;
  if (k.raceProgress >= lapLine) {
    if (k.checkpointsHit >= total) {
      k.lapsCompleted++;
      k.checkpointLap++;
      k.checkpointsHit = 0;
      events.push({ type: 'lap', kart: k, lap: k.lapsCompleted });
      if (k.lapsCompleted >= RACE.laps) {
        k.finished = true;
        events.push({ type: 'finish', kart: k });
      }
    } else {
      // Cut the course: the lap does not count; the next lap's checkpoints
      // must all be hit before the line counts again.
      k.checkpointLap++;
      k.checkpointsHit = 0;
      events.push({ type: 'missed', kart: k });
    }
  }
}

export function spinKart(k) {
  if (k.shield) {
    k.shield = false;
    return 'blocked';
  }
  if (k.spin > 0 || k.finished) return 'immune';
  k.spin = PHYSICS.spinTime;
  k.speed *= 0.45;
  k.drifting = false;
  k.driftCharge = 0;
  return 'spun';
}
