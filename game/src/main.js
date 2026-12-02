// MONSOON GP — bootstrap and game loop.
// One canvas, one requestAnimationFrame loop, fixed 1/60 s steps so the
// race plays the same on any machine. `?shot=<name>` renders a single
// deterministic frame for the screenshots (see shots.js) instead of the
// menu — the screenshots are real renders of this code, nothing staged.

import { createGame, startRace, updateGame, updateMenu, updateResults, handleGlobalKeys } from './game.js';
import { createInput } from './input.js';
import { drawWorld, drawHUD, drawMenu, drawResults, drawPause, VIEW_W, VIEW_H } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const game = createGame();
game.input = createInput(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  game.shotMode = shot;
  setupShot(game, shot);
  game.frozen = true;
}
// `?debug=1` exposes the game object for automated play-testing.
if (params.get('debug')) window.__game = game;

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    tick(STEP);
  }
  render();
  requestAnimationFrame(frame);
}

function tick(dt) {
  // Phase updates read the edge-triggered keys first; handleGlobalKeys runs
  // last because it clears them (pause/mute/restart) after everyone read.
  if (game.phase === 'menu') updateMenu(game);
  else if (game.phase === 'results') updateResults(game);
  else updateGame(game, dt);
  handleGlobalKeys(game);
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const t = game.frozen ? 12.5 : game.time;
  if (game.phase === 'menu') {
    drawMenu(ctx, game);
  } else if (game.phase === 'results') {
    drawWorld(ctx, game, t);
    drawResults(ctx, game);
  } else {
    drawWorld(ctx, game, t);
    drawHUD(ctx, game);
    if (game.paused) drawPause(ctx);
  }
}

// First gesture unlocks audio (browsers block autoplay).
window.addEventListener('pointerdown', () => game.audio.ensure(), { once: true });
window.addEventListener('keydown', () => game.audio.ensure(), { once: true });

requestAnimationFrame(frame);
