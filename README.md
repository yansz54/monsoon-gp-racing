# MONSOON GP — Night-Market Street Racing in the Rain

[![MONSOON GP — Make the best racing game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/yansz54/monsoon-gp-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/yansz54/monsoon-gp-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

**MONSOON GP: night-market street racing in the rain — 3 tracks, 6 cars, 8 rivals, 3-lap championship, drift boost, puddles and boost pads.**

A complete arcade racer that runs offline in a desktop browser from static files. Race a 3-lap championship through rain-soaked Indonesian night-market streets, a dusk mountain road of hairpins, and a coastal speedway at sunset — against 8 rivals who rubber-band to keep the field close for the whole race.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no install.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Handbrake — drift the corner, fill the boost meter |
| Shift | Spend a full boost meter for a surge |
| P | Pause · R restart · M mute · Esc menu |

Mouse works too: click the car cards, track cards and mode buttons.

## What is in the game

- **3 original tracks**, each with its own shape, weather and character:
  - **Pasar Malam Circuit** — night-market streets in monsoon rain: food-stall neon (SATE, BAKSO, ES TEH, MARTABAK), a ferris wheel, 5 standing-water puddles that steal grip, 2 boost pads.
  - **Merapi Ridge Run** — a dusk mountain road: alternating sweepers and S-bends, a volcano on the horizon, a shrine, a fast downhill run.
  - **Teluk Bay Speedway** — a coastal bowl at sunset: long sweepers, a beach straight, a pier, one late-braking hairpin.
- **6 cars that play differently** — KANCIL K-1 (grip), GARUDA S (balanced), KOMODO GT (power), MERAK R (drift), ELANG X (top speed), BADAK B (acceleration) — each with its own silhouette, top speed, acceleration, grip and drift.
- **8 named rivals** (RANI, BIMO, SARI, DEDI, MAYA, AGUS, LESTARI, JOKO) with their own skill, racing line and colour; they brake for corners, drift hairpins, dodge the car ahead, and rubber-band so the pack never strings out.
- **Real racing depth**: corners that reward braking early (the racing line slows for curvature ahead), puddles that hydroplane, boost pads on the straights, drift that fills a boost meter, off-track gravel that kills speed, car-to-car bumps with sparks, skid marks and tyre smoke that persist.
- **3 modes**: Championship (3 tracks, points 10-8-6-5-4-3-2-1, live standings), Single Race, Time Trial (solo, chase your best lap).
- **A race that feels like a race**: 3-2-1-GO light gantry, grid start from 9th, position tower with live gaps, lap counter, speedo in km/h, best/last lap times, minimap with every car, FINAL LAP and FINISH banners, confetti, results table and championship standings.
- **Synthesised sound**: engine pitch follows the speedo, tyre scrub while drifting, countdown beeps, finish jingle — all WebAudio, no audio files.

## Screenshots

The cover shows lap 2 of 3 at the market hairpin, mid-pack in the rain — the busiest honest moment of the race. The other shots show the grid start under the lights, the finish-line fight, and the track-select screen.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page; `game/src/` holds one file per job: `tracks.js` (circuits + centreline math), `physics.js` (car physics + car/rival definitions), `ai.js` (rival drivers + rubber-banding), `render.js` (world, cars, HUD, menus), `game.js` (race state, laps, championship), `input.js`, `audio.js`, `main.js` (loop), `shots.js` (deterministic screenshot scenes via `?shot=cover|start|finish|select`).
- `screenshots/` — 4 real renders of the game's own code.

## License

MIT — see `LICENSE`.
