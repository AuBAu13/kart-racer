// Game: the main loop and the state machine (title -> countdown ->
// racing -> paused / finished). Owns the karts, the items, the particles
// and the camera, and turns physics events into sounds and banners.

import { RACE, RACERS } from './config.js';
import { buildTrack } from './track.js';
import { createKart, gridSpot, updateKart } from './kart.js';
import { initAI, updateAI } from './ai.js';
import { createItemState, updateItems, useItem } from './items.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { drawHUD, hitButton } from './hud.js';
import {
  createParticles,
  spawnParticle,
  burst,
  confetti,
  updateParticles,
  drawWorld,
  drawMinimap,
} from './render.js';

export class Game {
  constructor(canvas, statusEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.statusEl = statusEl;
    this.track = buildTrack();
    this.input = new Input(canvas);
    this.audio = new SoundEngine();
    this.particles = createParticles();
    this.camera = { x: 0, y: 0 };
    this.viewW = 0;
    this.viewH = 0;
    this.now = 0;
    this.state = 'title';
    this.showHowto = false;
    // Attract/demo mode: ?demo=1 hands the player's kart to the AI.
    this.demoMode = new URLSearchParams(window.location.search).get('demo') === '1';
    this.demoTimer = 0;
    this.reset();
  }

  reset() {
    // The player starts at the back of the grid; the seven AI fill the
    // rows ahead in table order.
    const gridOrder = [...RACERS];
    gridOrder.push(gridOrder.shift());
    this.karts = gridOrder.map((racer, i) => {
      const spot = gridSpot(this.track, i);
      const kart = createKart(racer, spot.x, spot.y, spot.angle);
      kart.s = spot.s;
      kart.prevS = spot.s;
      kart.raceProgress = spot.s - this.track.length;
      kart.bestLap = null;
      return kart;
    });
    // Player starts at the back of the grid (slot 7).
    this.player = this.karts.find((k) => k.isPlayer);
    this.karts.forEach((k, i) => {
      if (!k.isPlayer) initAI(k, i);
    });
    // In demo mode the player's kart is driven by the same AI.
    if (this.demoMode) initAI(this.player, 7);
    this.items = createItemState(this.track);
    this.particles = createParticles();
    this.raceTime = 0;
    this.lapStart = 0;
    this.countdown = RACE.countdownSeconds;
    this.lastCount = RACE.countdownSeconds + 1;
    this.banner = null;
    this.bannerUntil = 0;
    this.finishTimer = 0;
    this.standings = [...this.karts];
    this.playerPosition = RACE.karts;
    this.bumpCooldown = 0;
    this.demoTimer = 0;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.setStatus('Comet Ring Rally. Press Enter or click Start Race.');
  }

  setStatus(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  showBanner(text, seconds = 1.6) {
    this.banner = text;
    this.bannerUntil = this.now + seconds;
  }

  start() {
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      this.now += dt;
      this.viewW = this.canvas.width;
      this.viewH = this.canvas.height;
      this.update(dt);
      this.render();
      this.input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // Race order: finished karts by time, then the rest by progress.
  computeStandings() {
    const order = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.raceProgress - a.raceProgress;
    });
    this.standings = order;
    this.playerPosition = order.indexOf(this.player) + 1;
    return order;
  }

  positionMap() {
    const order = this.computeStandings();
    const map = new Map();
    order.forEach((k, i) => map.set(k, i + 1));
    return map;
  }

  update(dt) {
    const input = this.input;

    // Global keys.
    if (input.wasPressed('KeyM')) {
      this.audio.setMuted(!this.audio.muted);
      this.setStatus(this.audio.muted ? 'Sound muted.' : 'Sound on.');
    }

    if (this.state === 'title') {
      const click = input.consumeClick();
      if (click) {
        const id = hitButton('title', this.viewW, this.viewH, click.x, click.y);
        if (id === 'start') this.beginRace();
        else if (id === 'demo') this.toggleDemo();
        else if (id === 'howto') {
          this.showHowto = !this.showHowto;
          this.audio.ensure();
          this.audio.click();
        }
      } else if (input.wasPressed('Enter')) {
        this.beginRace();
      } else if (input.wasPressed('KeyD')) {
        // D is the steering key while racing, so the toggle only lives here.
        this.toggleDemo();
      }
      // Attract mode: start the race by itself a moment after the title.
      if (this.demoMode && this.state === 'title') {
        this.demoTimer += dt;
        if (this.demoTimer >= 2.5) this.beginRace();
      }
      return;
    }

    if (this.state === 'paused') {
      const click = input.consumeClick();
      if (click) {
        const id = hitButton('paused', this.viewW, this.viewH, click.x, click.y);
        if (id === 'resume') this.resume();
        else if (id === 'restart') this.beginRace();
        else if (id === 'quit') {
          this.reset();
          this.state = 'title';
          this.setStatus('Comet Ring Rally. Press Enter or click Start Race.');
        }
      } else if (input.wasPressed('Escape', 'KeyP', 'Enter')) {
        this.resume();
      } else if (input.wasPressed('KeyR')) {
        this.beginRace();
      }
      return;
    }

    if (this.state === 'finished') {
      const click = input.consumeClick();
      if (click) {
        const id = hitButton('finished', this.viewW, this.viewH, click.x, click.y);
        if (id === 'restart') this.beginRace();
      } else if (input.wasPressed('KeyR', 'Enter')) {
        this.beginRace();
      }
      updateParticles(this.particles, dt);
      // Attract mode: loop back to the title and run another race.
      if (this.demoMode) {
        this.demoTimer += dt;
        if (this.demoTimer >= 8) {
          this.reset();
          this.state = 'title';
        }
      }
      return;
    }

    // Countdown and racing.
    if (input.wasPressed('Escape', 'KeyP')) {
      this.state = 'paused';
      this.audio.engine(0, false, false);
      this.setStatus('Paused. Esc to resume, R to restart.');
      return;
    }
    if (input.wasPressed('KeyR')) {
      this.beginRace();
      return;
    }

    if (this.state === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n >= 0) {
        this.lastCount = n;
        this.audio.countBeep(n === 0);
      }
      if (this.countdown <= -0.7) {
        this.state = 'racing';
        this.lapStart = 0;
        this.setStatus('Racing. Three laps of the Firefly Loop.');
      }
      this.audio.engine(0.12, false, true);
      return;
    }

    // --- Racing. ---
    this.raceTime += dt;
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    const events = [];
    const positions = this.positionMap();

    // Player: human input, or the same AI that drives the rivals in demo mode.
    if (!this.player.finished) {
      let controls;
      if (this.demoMode) {
        controls = updateAI(this.player, this.player, this.track, this.items, dt, events);
      } else {
        controls = input.driveControls();
      }
      updateKart(this.player, controls, dt, this.track, events);
      const click = input.consumeClick();
      if (!this.demoMode) {
        if (input.wasPressed('KeyE')) useItem(this.items, this.player, events);
        if (click && click.x >= 16 && click.x <= 108 && click.y >= this.viewH - 92 && click.y <= this.viewH - 16) {
          useItem(this.items, this.player, events);
        }
      }
    }

    // AI.
    for (const kart of this.karts) {
      if (kart.isPlayer || kart.finished) continue;
      const controls = updateAI(kart, this.player, this.track, this.items, dt, events);
      updateKart(kart, controls, dt, this.track, events);
    }

    // Soft kart-to-kart separation so rivals cannot stack on one spot.
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 36) {
          const push = (36 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    updateItems(this.items, this.karts, positions, dt, events);
    updateParticles(this.particles, dt);
    this.handleEvents(events);

    // Engine hum follows the player.
    const speed01 = Math.min(1, Math.abs(this.player.speed) / 560);
    this.audio.engine(speed01, this.player.drifting, true);

    // Camera follows the player.
    const follow = Math.min(1, dt * 5);
    this.camera.x += (this.player.x - this.camera.x) * follow;
    this.camera.y += (this.player.y - this.camera.y) * follow;

    // Player finished: celebrate, then show the standings.
    if (this.player.finished && this.finishTimer === 0) {
      this.finishTimer = 1.4;
      this.audio.fanfare();
      confetti(this.particles, this.player.x, this.player.y - 40, 90);
      this.showBanner(this.playerPosition === 1 ? 'YOU WIN!' : 'FINISH!', 1.4);
    }
    if (this.finishTimer > 0) {
      this.finishTimer -= dt;
      if (Math.random() < dt * 8) {
        confetti(this.particles, this.player.x + (Math.random() - 0.5) * 160, this.player.y - 60, 4);
      }
      if (this.finishTimer <= 0) this.finishRace();
    }

    this.computeStandings();
  }

  handleEvents(events) {
    for (const ev of events) {
      const isPlayer = ev.kart && ev.kart.isPlayer;
      switch (ev.type) {
        case 'smoke':
          spawnParticle(this.particles, {
            x: ev.x,
            y: ev.y,
            vx: (Math.random() - 0.5) * 30,
            vy: (Math.random() - 0.5) * 30,
            life: 0.55,
            size: 7,
            color: ev.color,
            kind: 'smoke',
            grow: 22,
          });
          break;
        case 'miniboost':
          if (isPlayer) this.audio.boost();
          burst(this.particles, ev.kart.x, ev.kart.y, '#ffd23f', 10, 160, 'dot');
          break;
        case 'padboost':
        case 'itemboost':
          if (isPlayer) this.audio.boost();
          burst(this.particles, ev.kart.x, ev.kart.y, '#ff9f1c', 12, 200, 'dot');
          break;
        case 'bump':
          if (isPlayer && this.bumpCooldown <= 0) {
            this.bumpCooldown = 0.3;
            this.audio.bump();
          }
          break;
        case 'pickup':
          if (isPlayer) this.audio.pickup();
          break;
        case 'shellfire':
          if (isPlayer) this.audio.shellFire();
          break;
        case 'bubble':
          if (isPlayer) this.audio.bubble();
          break;
        case 'shellhit':
        case 'slickhit':
          if (ev.outcome === 'spun') {
            if (isPlayer || ev.kart) this.audio.spinHit();
            burst(this.particles, ev.x, ev.y, '#4cc9f0', 14, 220, 'dot');
          } else if (ev.outcome === 'blocked') {
            if (isPlayer) this.audio.bubble();
            burst(this.particles, ev.x, ev.y, '#80ed99', 10, 160, 'dot');
          }
          break;
        case 'lap':
          if (isPlayer) {
            const lapTime = this.raceTime - this.lapStart;
            this.lapStart = this.raceTime;
            if (!this.player.bestLap || lapTime < this.player.bestLap) {
              this.player.bestLap = lapTime;
            }
            this.audio.lapJingle();
            if (ev.lap === RACE.laps - 1) this.showBanner('FINAL LAP!', 1.8);
            else this.showBanner(`LAP ${ev.lap + 1}`, 1.6);
          }
          break;
        case 'missed':
          if (isPlayer) this.showBanner('MISSED A CHECKPOINT!', 1.8);
          break;
        case 'finish':
          ev.kart.finishTime = this.raceTime;
          break;
        default:
          break;
      }
    }
  }

  finishRace() {
    // Give unfinished rivals a projected finish time so the table is full.
    const total = RACE.laps * this.track.length;
    for (const kart of this.karts) {
      if (!kart.finished) {
        const remaining = Math.max(0, total - kart.raceProgress);
        kart.finishTime = this.raceTime + remaining / 420;
        kart.finished = true;
      }
    }
    this.computeStandings();
    this.state = 'finished';
    this.audio.engine(0, false, false);
    const pos = this.playerPosition;
    this.setStatus(
      `Race over. You finished ${pos === 1 ? '1st' : pos === 2 ? '2nd' : pos === 3 ? '3rd' : `${pos}th`} of ${RACE.karts}. Press R to race again.`,
    );
  }

  // Flip demo (attract) mode from the title screen. Turning it on gives
  // the player's kart its AI driver; turning it off hands it back.
  toggleDemo() {
    this.demoMode = !this.demoMode;
    this.audio.ensure();
    this.audio.click();
    if (this.demoMode) {
      this.reset();
      this.setStatus('Demo mode on — the AI will drive Nova. Press D to take the wheel.');
    } else {
      this.setStatus('Demo mode off. Press Enter or click Start Race.');
    }
  }

  beginRace() {
    this.audio.ensure();
    this.audio.click();
    this.reset();
    this.state = 'countdown';
    this.setStatus('Get ready… 3, 2, 1, GO!');
  }

  resume() {
    this.state = this.countdown > 0 && this.raceTime === 0 ? 'countdown' : 'racing';
    this.audio.ensure();
    this.audio.click();
    this.setStatus('Racing. Three laps of the Firefly Loop.');
  }

  render() {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#4a9e4f';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 - this.camera.x, h / 2 - this.camera.y);
    drawWorld(ctx, this);
    ctx.restore();

    // Minimap, top-right (hidden behind the title menu overlay).
    if (this.state !== 'title') {
      drawMinimap(ctx, this, w - 216, 14, 200, 134);
    }

    drawHUD(ctx, this);
  }
}
