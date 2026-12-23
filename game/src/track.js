// Firefly Loop track geometry: a closed Catmull-Rom centreline sampled into
// a dense polyline, plus checkpoints, boost pads, item-box spots, the
// shortcut chord and the trackside decorations. All distances are in world
// units; the lap length is the polyline length.

import { TRACK, TRACK_POINTS, WORLD, clamp, mulberry32 } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildSamples() {
  const pts = TRACK_POINTS.map(([x, y]) => ({ x, y }));
  const n = pts.length;
  const per = 60;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      samples.push(catmullRom(p0, p1, p2, p3, j / per));
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    a.s = length;
    a.angle = Math.atan2(dy, dx);
    length += Math.hypot(dx, dy);
  }
  return { samples, length };
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), t, x: cx, y: cy };
}

export function buildTrack() {
  const { samples, length } = buildSamples();
  const sStart = TRACK.shortcutStart * length;
  const sEnd = TRACK.shortcutEnd * length;

  const track = {
    samples,
    length,
    halfWidth: TRACK.halfWidth,
    checkpointFractions: TRACK.checkpointFractions,
    shortcut: {
      a: null,
      b: null,
      sStart,
      sEnd,
      halfWidth: TRACK.shortcutHalfWidth,
    },
    boostPads: [],
    itemBoxSpots: [],
    decorations: [],
  };

  // Point a distance d along the centreline (wraps around the loop).
  track.pointAt = (d) => {
    let wrapped = ((d % length) + length) % length;
    // Binary search over the samples' cumulative s values.
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].s <= wrapped) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[(lo + 1) % samples.length];
    const seg = b.s > a.s ? b.s - a.s : length - a.s;
    const t = seg === 0 ? 0 : clamp((wrapped - a.s) / seg, 0, 1);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: a.angle,
      s: wrapped,
    };
  };

  track.shortcut.a = track.pointAt(sStart);
  track.shortcut.b = track.pointAt(sEnd);

  // Nearest point on the loop or on the shortcut chord, whichever is
  // closer. Returns the centreline distance s, the closest point and how
  // far off the racing line the query point is.
  track.nearest = (x, y) => {
    let bestDist = Infinity;
    let best = null;
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      const dx = x - p.x;
      const dy = y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) {
        bestDist = d2;
        best = p;
      }
    }
    let result = { s: best.s, x: best.x, y: best.y, angle: best.angle, dist: Math.sqrt(bestDist) };
    const sc = track.shortcut;
    const chord = distanceToSegment(x, y, sc.a.x, sc.a.y, sc.b.x, sc.b.y);
    if (chord.dist < result.dist && chord.dist < sc.halfWidth + 30) {
      const s = sc.sStart + chord.t * (sc.sEnd - sc.sStart);
      result = {
        s,
        x: chord.x,
        y: chord.y,
        angle: Math.atan2(sc.b.y - sc.a.y, sc.b.x - sc.a.x),
        dist: chord.dist,
        onShortcut: true,
      };
    }
    return result;
  };

  track.boostPads = TRACK.boostPadFractions.map((f) => {
    const p = track.pointAt(f * length);
    return { x: p.x, y: p.y, angle: p.angle, s: p.s };
  });

  track.itemBoxSpots = [];
  for (const f of TRACK.itemBoxFractions) {
    const p = track.pointAt(f * length);
    const px = -Math.sin(p.angle);
    const py = Math.cos(p.angle);
    track.itemBoxSpots.push({ x: p.x + px * 46, y: p.y + py * 46, angle: p.angle, s: p.s });
    track.itemBoxSpots.push({ x: p.x - px * 46, y: p.y - py * 46, angle: p.angle, s: p.s });
  }

  // Trees and rocks scattered outside the racing line, deterministic.
  const rng = mulberry32(20261223);
  const sc = track.shortcut;
  for (let i = 0; i < 420 && track.decorations.length < 240; i++) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    const near = track.nearest(x, y);
    if (near.dist < TRACK.halfWidth + 95) continue;
    const chord = distanceToSegment(x, y, sc.a.x, sc.a.y, sc.b.x, sc.b.y);
    if (chord.dist < TRACK.shortcutHalfWidth + 95) continue;
    track.decorations.push({
      x,
      y,
      r: 16 + rng() * 22,
      kind: rng() < 0.72 ? 'tree' : 'rock',
      shade: rng(),
    });
  }

  return track;
}
