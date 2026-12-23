# Comet Ring Rally — Firefly Loop

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/AuBAu13/kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/AuBAu13/kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entry for make.fun bounty **“Make the best kart racer game”**
(`best-kart-racer-game-20261222-1600`, ends 2026-12-24 00:00 Beijing time).

## Play it

Open `game/index.html` in a desktop browser, or serve it locally with
`node serve.ts` and open http://localhost:8080. No build step, no
libraries, no network requests: plain static files, and every sound is
synthesized live with WebAudio.

## The game

**Comet Ring Rally** is a top-down 2D kart racer on the **Firefly Loop**, an
original closed circuit with a chicane, two boost pads and a hidden
shortcut: a gap in the right-hand bulge cuts the corner — if you dare to
take it. You are Nova, kart #7, starting at the back of an 8-kart grid
against seven AI rivals, each with its own colour, number, skill and
racing lane. Three laps, first across the line wins.

**Driving:** Arrow keys or WASD to steer and accelerate. Hold Space or
Shift to drift — drift long enough to charge gold sparks, then release
for a mini-boost. Grass and sand slow you down, and the track edge will
push you back, so the racing line matters.

**Items:** drive through a floating `?` box to pick one up, then press E
(or click the item slot) to use it:

- **Rocket Boost** — a surge of speed.
- **Spin Shell** — fires ahead and spins whoever it hits a full turn.
- **Slick Drop** — leaves an oil patch behind you that spins the next kart
  over it.
- **Guard Bubble** — a shield that blocks one attack.

**Rules that keep it honest:** a lap only counts after you cross every
checkpoint in order, so cutting across the grass never counts. Positions
are live on the HUD, with lap, timer, best lap, speed, a minimap and a
3-2-1-GO start. Esc / P pauses, M mutes, R restarts.

## Files

- `game/src/config.js` — constants, track data, the eight racers.
- `game/src/track.js` — centreline, checkpoints, shortcut, lap logic data.
- `game/src/kart.js` — kart physics, drifting, boosts, lap counting.
- `game/src/ai.js` — AI driving, rubber-banding, item use.
- `game/src/items.js` — item boxes, pickups, shells and slicks.
- `game/src/audio.js` — WebAudio synthesized sound effects.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/render.js` — Canvas drawing, camera, particles, minimap.
- `game/src/hud.js` — HUD, menus, countdown, results screen.
- `game/src/game.js` — main loop and game state machine.
- `game/src/main.js` — startup entry point.

Everything in this game — the track, the racers, the items, the art and
the sounds — is original, made for this entry.
