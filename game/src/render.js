// Canvas rendering: the world (grass, track with red-white curbs, boost
// pads, the shortcut chord, trees and rocks), the eight karts, item boxes,
// shells and slicks, particles, and the minimap. The camera follows the
// player; the world is drawn north-up.

import { TRACK, WORLD } from './config.js';

// ---------- particles ----------

export function createParticles() {
  return { list: [] };
}

export function spawnParticle(particles, p) {
  if (particles.list.length > 500) particles.list.shift();
  particles.list.push({
    x: p.x,
    y: p.y,
    vx: p.vx ?? 0,
    vy: p.vy ?? 0,
    life: p.life ?? 0.6,
    maxLife: p.life ?? 0.6,
    size: p.size ?? 6,
    color: p.color ?? '#ffffff',
    kind: p.kind ?? 'dot',
    grow: p.grow ?? 0,
  });
}

export function burst(particles, x, y, color, count, speed, kind = 'dot') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    spawnParticle(particles, {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5,
      size: 4 + Math.random() * 5,
      color,
      kind,
    });
  }
}

export function confetti(particles, x, y, count) {
  const colors = ['#ffd23f', '#e74c3c', '#4cc9f0', '#2ecc71', '#9b59b6', '#ff9f1c'];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
    const v = 180 + Math.random() * 320;
    spawnParticle(particles, {
      x: x + (Math.random() - 0.5) * 60,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1.2 + Math.random() * 0.8,
      size: 4 + Math.random() * 4,
      color: colors[i % colors.length],
      kind: 'confetti',
      grow: 0,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.list.length - 1; i >= 0; i--) {
    const p = particles.list[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 1.4 * dt;
    if (p.kind === 'confetti') p.vy += 260 * dt;
    if (p.kind === 'smoke') {
      p.size += p.grow * dt;
      p.vx *= 1 - 2 * dt;
      p.vy *= 1 - 2 * dt;
    }
  }
}

// ---------- world drawing ----------

function pathThrough(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function offsetPoints(samples, distance) {
  return samples.map((p) => {
    const px = -Math.sin(p.angle);
    const py = Math.cos(p.angle);
    return { x: p.x + px * distance, y: p.y + py * distance };
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, game) {
  const { track } = game;
  const cam = game.camera;

  // Grass with mowing stripes.
  ctx.fillStyle = '#4a9e4f';
  ctx.fillRect(cam.x - game.viewW / 2 - 40, cam.y - game.viewH / 2 - 40, game.viewW + 80, game.viewH + 80);
  ctx.fillStyle = '#439548';
  const stripe = 180;
  const startX = Math.floor((cam.x - game.viewW / 2) / stripe) * stripe;
  for (let x = startX; x < cam.x + game.viewW / 2 + stripe; x += stripe * 2) {
    ctx.fillRect(x, cam.y - game.viewH / 2 - 40, stripe, game.viewH + 80);
  }

  // Shortcut chord asphalt, drawn under the main track.
  const sc = track.shortcut;
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = sc.halfWidth * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sc.a.x, sc.a.y);
  ctx.lineTo(sc.b.x, sc.b.y);
  ctx.stroke();

  // Main track asphalt.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.lineJoin = 'round';
  pathThrough(ctx, track.samples);
  ctx.stroke();

  // Sandy shoulders just outside the asphalt.
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 16;
  pathThrough(ctx, offsetPoints(track.samples, track.halfWidth + 8));
  ctx.stroke();
  pathThrough(ctx, offsetPoints(track.samples, -(track.halfWidth + 8)));
  ctx.stroke();

  // Red-white curbs on both edges, dashed in alternating blocks.
  const curb = TRACK.curbWidth;
  for (const side of [1, -1]) {
    const edge = offsetPoints(track.samples, side * (track.halfWidth - curb / 2));
    for (let i = 0; i < edge.length; i += 2) {
      const a = edge[i];
      const b = edge[(i + 1) % edge.length];
      ctx.strokeStyle = i % 4 === 0 ? '#e63946' : '#f1faee';
      ctx.lineWidth = curb;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Centre dashes.
  ctx.strokeStyle = 'rgba(241, 250, 238, 0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  pathThrough(ctx, track.samples);
  ctx.stroke();
  ctx.setLineDash([]);

  // Boost pads: orange chevrons.
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = '#ff9f1c';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 34 - 16, -42);
      ctx.lineTo(k * 34 + 16, 0);
      ctx.lineTo(k * 34 - 16, 42);
      ctx.lineTo(k * 34 + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Finish line: checkered band across the track at s = 0.
  const start = track.pointAt(0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const rows = 2;
  const cols = 8;
  const cellW = 16;
  const cellH = (track.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f1faee';
      ctx.fillRect(r * cellW - cellW, -track.halfWidth + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();

  // Shortcut sign.
  const midX = (sc.a.x + sc.b.x) / 2;
  const midY = (sc.a.y + sc.b.y) / 2;
  const scAngle = Math.atan2(sc.b.y - sc.a.y, sc.b.x - sc.a.x);
  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(scAngle);
  ctx.fillStyle = 'rgba(17, 17, 17, 0.55)';
  roundRect(ctx, -78, -16, 156, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT', 0, 1);
  ctx.restore();

  // Decorations: trees and rocks.
  for (const d of track.decorations) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(d.x - 4, d.y - 4, 8, 10);
      ctx.fillStyle = d.shade > 0.5 ? '#2e7d32' : '#388e3c';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 6, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - 6 - d.r * 0.3, d.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = d.shade > 0.5 ? '#8d8d8d' : '#757575';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.2, d.y - d.r * 0.2, d.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Oil slicks.
  for (const sl of game.items.slicks) {
    ctx.fillStyle = 'rgba(20, 16, 40, 0.75)';
    ctx.beginPath();
    ctx.ellipse(sl.x, sl.y, 30, 20, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(131, 56, 236, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sl.x - 6, sl.y - 3, 14, 8, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Item boxes: spinning cyan cubes with a "?".
  for (const box of game.items.boxes) {
    if (!box.active) continue;
    ctx.save();
    ctx.translate(box.x, box.y);
    const wobble = 1 + Math.sin(box.phase * 2) * 0.08;
    ctx.scale(wobble, wobble);
    ctx.rotate(Math.sin(box.phase) * 0.25);
    ctx.fillStyle = '#00b4d8';
    roundRect(ctx, -17, -17, 34, 34, 7);
    ctx.fill();
    ctx.strokeStyle = '#caf0f8';
    ctx.lineWidth = 3;
    roundRect(ctx, -17, -17, 34, 34, 7);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }

  // Shells.
  for (const sh of game.items.shells) {
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.angle);
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Karts, slowest first so the leaders draw on top.
  const ordered = [...game.karts].sort((a, b) => a.raceProgress - b.raceProgress);
  for (const kart of ordered) drawKart(ctx, kart);

  // Particles.
  for (const p of game.particles.list) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    if (p.kind === 'smoke') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawKart(ctx, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Soft shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(kart.angle + (kart.spinAngle || 0));

  // Wheels.
  ctx.fillStyle = '#111111';
  for (const [wx, wy] of [[-14, -13], [12, -13], [-14, 13], [12, 13]]) {
    roundRect(ctx, wx - 6, wy - 4, 12, 8, 2);
    ctx.fill();
  }

  // Body.
  ctx.fillStyle = kart.color;
  roundRect(ctx, -20, -13, 40, 26, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, -20, -13, 40, 26, 8);
  ctx.stroke();

  // Nose.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(20, -9);
  ctx.lineTo(27, 0);
  ctx.lineTo(20, 9);
  ctx.closePath();
  ctx.fill();

  // Driver helmet.
  ctx.fillStyle = '#f1faee';
  ctx.beginPath();
  ctx.arc(-4, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(0, 0, 5, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.fill();

  // Number plate.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(-13, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.number), -13, 0.5);

  ctx.restore();

  // Guard bubble.
  if (kart.shield) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(128, 237, 153, 0.9)';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(128, 237, 153, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Boost flame behind the kart.
  if (kart.boostTime > 0 || kart.miniBoostTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle);
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.lineTo(-20 - flick, 0);
    ctx.lineTo(-20, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.lineTo(-20 - flick * 0.6, 0);
    ctx.lineTo(-20, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Player marker: a small white ring above the kart.
  if (kart.isPlayer) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(-6, -34);
    ctx.lineTo(6, -34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ---------- minimap ----------

export function drawMinimap(ctx, game, x, y, w, h) {
  const scaleX = w / WORLD.width;
  const scaleY = h / WORLD.height;
  const scale = Math.min(scaleX, scaleY);
  const ox = x + (w - WORLD.width * scale) / 2;
  const oy = y + (h - WORLD.height * scale) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 12, 0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.stroke();

  ctx.strokeStyle = '#cfd8dc';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  game.track.samples.forEach((p, i) => {
    const mx = ox + p.x * scale;
    const my = oy + p.y * scale;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();

  const sc = game.track.shortcut;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + sc.a.x * scale, oy + sc.a.y * scale);
  ctx.lineTo(ox + sc.b.x * scale, oy + sc.b.y * scale);
  ctx.stroke();

  for (const kart of game.karts) {
    const mx = ox + kart.x * scale;
    const my = oy + kart.y * scale;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(mx, my, kart.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}
