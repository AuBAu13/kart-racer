// HUD and screens, all drawn on the canvas: the title menu, the racing
// HUD (lap, position, item slot, speed, timer, minimap), the 3-2-1-GO
// countdown, banners, the pause overlay and the results screen. Button
// layout lives here so drawing and click hit-testing always agree.

import { ITEM_DEFS, RACE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function button(ctx, rect, label, accent) {
  ctx.fillStyle = accent ? '#ffd23f' : 'rgba(255,255,255,0.14)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = accent ? '#b8860b' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.fillStyle = accent ? '#1a1a1a' : '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
}

// Button rectangles for each state, given the viewport size.
export function buttonRects(state, w, h) {
  const cx = w / 2;
  if (state === 'title') {
    return {
      start: { x: cx - 130, y: h * 0.62, w: 260, h: 62 },
      howto: { x: cx - 130, y: h * 0.62 + 78, w: 260, h: 46 },
      demo: { x: w - 236, y: 20, w: 216, h: 44 },
    };
  }
  if (state === 'paused') {
    return {
      resume: { x: cx - 130, y: h / 2 + 10, w: 260, h: 56 },
      restart: { x: cx - 130, y: h / 2 + 80, w: 260, h: 56 },
      quit: { x: cx - 130, y: h / 2 + 150, w: 260, h: 56 },
    };
  }
  if (state === 'finished') {
    return {
      restart: { x: cx - 130, y: h - 96, w: 260, h: 56 },
    };
  }
  return {};
}

export function hitButton(state, w, h, x, y) {
  const rects = buttonRects(state, w, h);
  for (const [id, r] of Object.entries(rects)) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
  }
  return null;
}

function formatTime(t) {
  if (!Number.isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 18, 12, 0.68)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

export function drawHUD(ctx, game) {
  const w = game.viewW;
  const h = game.viewH;
  const player = game.player;
  const state = game.state;

  if (state === 'title') {
    drawTitle(ctx, game, w, h);
    return;
  }

  // --- Top-left: lap and position. ---
  panel(ctx, 16, 14, 210, 76);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lapsCompleted + 1, RACE.laps)}/${RACE.laps}`, 30, 44);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${ordinal(game.playerPosition)} / ${RACE.karts}`, 30, 74);

  // --- Top-centre: race time and best lap. ---
  panel(ctx, w / 2 - 110, 14, 220, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(formatTime(game.raceTime), w / 2, 44);
  ctx.fillStyle = '#b0bec5';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(
    player.bestLap ? `Best lap ${formatTime(player.bestLap)}` : 'Best lap --:--.--',
    w / 2,
    72,
  );

  // --- Item slot, bottom-left. ---
  panel(ctx, 16, h - 92, 92, 76);
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    ctx.fillStyle = def.color;
    roundRect(ctx, 28, h - 80, 68, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.name, 62, h - 52);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('E / click to use', 62, h - 34);
  } else {
    ctx.fillStyle = '#78909c';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('no item', 62, h - 52);
  }

  // --- Speed, bottom-right. ---
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  ctx.fillText(`${kmh}`, w - 24, h - 44);
  ctx.fillStyle = '#b0bec5';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('km/h', w - 24, h - 22);
  if (player.offroad) {
    ctx.fillStyle = '#ffb74d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('OFF ROAD — slow!', w - 24, h - 84);
  }

  // Demo badge so a screenshot always shows the AI is driving.
  if (game.demoMode) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('DEMO MODE — AI driving', w / 2, h - 22);
  }

  // --- Countdown. ---
  if (state === 'countdown') {
    const n = Math.ceil(game.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = n === 0 ? '#2ecc71' : '#ffffff';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(n === 0 ? 'GO!' : String(n), w / 2, h / 2 + 40);
    ctx.shadowBlur = 0;
  }

  // --- Banner (lap, final lap, missed checkpoint, finish). ---
  if (game.banner && game.bannerUntil > game.now) {
    const alpha = Math.min(1, (game.bannerUntil - game.now) / 0.4);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 14;
    ctx.fillText(game.banner, w / 2, h * 0.3);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // --- Pause / results overlays. ---
  if (state === 'paused') drawPaused(ctx, game, w, h);
  if (state === 'finished') drawResults(ctx, game, w, h);
}

function drawTitle(ctx, game, w, h) {
  // Dim the track behind the menu.
  ctx.fillStyle = 'rgba(6, 12, 8, 0.62)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillText('COMET RING RALLY', w / 2, h * 0.26);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('Firefly Loop  •  8 karts  •  3 laps', w / 2, h * 0.26 + 46);
  ctx.fillStyle = '#b0bec5';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Watch for the gap in the right-hand bulge — the shortcut is faster, if you dare.', w / 2, h * 0.26 + 78);
  ctx.fillStyle = game.demoMode ? '#ffd23f' : '#b0bec5';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    game.demoMode
      ? 'Demo mode ON — the AI drives Nova. Press D or click DEMO to take the wheel.'
      : 'Demo mode: press D or click DEMO (top right) and the AI will drive Nova.',
    w / 2,
    h * 0.26 + 108,
  );

  const rects = buttonRects('title', w, h);
  button(ctx, rects.start, 'START RACE', true);
  button(ctx, rects.howto, game.showHowto ? 'HIDE CONTROLS' : 'HOW TO PLAY', false);
  button(ctx, rects.demo, game.demoMode ? 'DEMO: ON' : 'DEMO: OFF', game.demoMode);

  if (game.showHowto) {
    panel(ctx, w / 2 - 300, h * 0.62 + 140, 600, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      'Drive: Arrow keys or WASD.  Drift: hold Space / Shift.',
      'Release a charged drift (gold sparks) for a mini-boost.',
      'Item: drive through a ? box, then press E or click the item slot.',
      'Rocket Boost speeds you up; Spin Shell spins a rival; Slick Drop',
      'leaves a spinning oil patch; Guard Bubble blocks one hit.',
      'Orange chevrons are boost pads. Esc / P pauses, M mutes, R restarts.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2 - 284, h * 0.62 + 168 + i * 24));
  } else {
    ctx.fillStyle = '#b0bec5';
    ctx.font = '17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Arrows / WASD to drive  •  Space to drift  •  E to use an item', w / 2, h * 0.62 + 150);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('An original game — no assets, no network, all sound synthesized live.', w / 2, h - 20);
}

function drawPaused(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 60);
  const rects = buttonRects('paused', w, h);
  button(ctx, rects.resume, 'RESUME', true);
  button(ctx, rects.restart, 'RESTART RACE', false);
  button(ctx, rects.quit, 'BACK TO MENU', false);
}

function drawResults(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.66)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 46px system-ui, sans-serif';
  const pos = game.playerPosition;
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(pos)}`, w / 2, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Your time: ${formatTime(game.player.finishTime)}`, w / 2, 132);

  // Standings table.
  const rows = game.standings;
  const tableW = 460;
  const tableX = w / 2 - tableW / 2;
  const tableY = 160;
  panel(ctx, tableX, tableY, tableW, 40 + rows.length * 34);
  ctx.textAlign = 'left';
  rows.forEach((kart, i) => {
    const y = tableY + 30 + i * 34;
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = kart.isPlayer ? 'bold 19px system-ui, sans-serif' : '19px system-ui, sans-serif';
    ctx.fillText(`${ordinal(i + 1)}`, tableX + 18, y);
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(tableX + 78, y - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.fillText(`${kart.name}  #${kart.number}`, tableX + 96, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(kart.finishTime), tableX + tableW - 18, y);
    ctx.textAlign = 'left';
  });

  const rects = buttonRects('finished', w, h);
  button(ctx, rects.restart, 'RACE AGAIN (R)', true);
}
