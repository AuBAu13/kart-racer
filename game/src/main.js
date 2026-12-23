// Comet Ring Rally — startup. Sizes the canvas to the window and starts
// the game loop. The game itself lives in game.js; this file only boots it.

import { Game } from './game.js';
import { RACE } from './config.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const game = new Game(canvas, status);
game.start();

// Read-only debug handle for automated checks and screenshots: a snapshot
// of the current race state. No write access to the game is exposed.
window.__kartGame = {
  getState() {
    return {
      phase: game.state,
      lap: Math.min(game.player.lapsCompleted + 1, RACE.laps),
      totalLaps: RACE.laps,
      position: game.playerPosition,
      totalKarts: RACE.karts,
      elapsedMs: Math.round(game.raceTime * 1000),
      playerSpeedKmh: Math.round(Math.abs(game.player.speed) * 0.32),
      finished: game.player.finished,
      demoMode: game.demoMode,
    };
  },
};
