// Comet Ring Rally — shared constants, track data and the eight racers.
// Everything here is original: no names, characters, art or music from any
// commercial game. The track, the racers and the items were invented for
// this entry.

export const WORLD = { width: 3600, height: 2400 };

// Firefly Loop: a closed loop of Catmull-Rom control points, driven
// clockwise (y grows downwards). The loop starts mid-way along the long
// bottom straight so the grid and the finish line sit on a straight, not
// in a corner. The long right-hand bulge is where the shortcut chord cuts
// across; the bottom straight is the start/finish.
export const TRACK_POINTS = [
  [2050, 1930],
  [2750, 1820],
  [3180, 1520],
  [3300, 1080],
  [3120, 640],
  [2560, 430],
  [1850, 470],
  [1350, 560],
  [1080, 850],
  [980, 1250],
  [760, 1560],
  [560, 1780],
  [1250, 1960],
];

export const TRACK = {
  halfWidth: 95,
  curbWidth: 14,
  // Fractions of the lap where a checkpoint must be crossed, in order.
  checkpointFractions: [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875],
  boostPadFractions: [0.935, 0.405],
  itemBoxFractions: [0.865, 0.985, 0.115, 0.235, 0.365, 0.485, 0.605, 0.725],
  // The shortcut chord: leaves the main loop at 6.5% of the lap and rejoins
  // at 18.5%, cutting across the right-hand bulge.
  shortcutStart: 0.065,
  shortcutEnd: 0.185,
  shortcutHalfWidth: 62,
};

export const RACE = {
  laps: 3,
  karts: 8,
  countdownSeconds: 3,
};

export const PHYSICS = {
  accel: 430,
  brake: 720,
  reverseMax: 150,
  topSpeed: 520,
  offroadTopSpeed: 295,
  drag: 0.5,
  offroadDrag: 1.7,
  steerRate: 2.7,
  driftSteerRate: 3.9,
  driftMinSpeed: 130,
  driftChargeForBoost: 0.55,
  miniBoostTime: 0.9,
  miniBoostSpeed: 645,
  rocketBoostTime: 1.6,
  rocketBoostSpeed: 725,
  spinTime: 1.1,
};

export const ITEM_DEFS = {
  boost: { name: 'Rocket Boost', color: '#ff9f1c', blurb: 'A rocket surge of speed' },
  shell: { name: 'Spin Shell', color: '#4cc9f0', blurb: 'Fires ahead; spins whoever it hits' },
  slick: { name: 'Slick Drop', color: '#8338ec', blurb: 'Leaves a spinning oil slick behind' },
  bubble: { name: 'Guard Bubble', color: '#80ed99', blurb: 'Blocks one attack' },
};

// Eight original racers. The player is Nova (kart 7, comet yellow).
export const RACERS = [
  { name: 'Nova', color: '#ffd23f', number: 7, isPlayer: true, skill: 1.0 },
  { name: 'Pip', color: '#e74c3c', number: 3, isPlayer: false, skill: 0.99 },
  { name: 'Moss', color: '#2ecc71', number: 12, isPlayer: false, skill: 0.97 },
  { name: 'Bram', color: '#3498db', number: 21, isPlayer: false, skill: 0.96 },
  { name: 'Wren', color: '#9b59b6', number: 5, isPlayer: false, skill: 0.94 },
  { name: 'Ash', color: '#95a5a6', number: 18, isPlayer: false, skill: 0.92 },
  { name: 'Kip', color: '#e67e22', number: 9, isPlayer: false, skill: 0.9 },
  { name: 'Luna', color: '#1abc9c', number: 27, isPlayer: false, skill: 0.88 },
];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

// Deterministic tiny PRNG so decorations are the same every load.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
