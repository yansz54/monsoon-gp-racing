// MONSOON GP — the race itself: state machine, laps, positions, collisions,
// championship points, particles and the message feed.
// Phases: menu → countdown → racing → results. Menus step car → track → mode
// (mode first only when starting fresh). A lap counts when all 12
// checkpoints are passed in order and the car crosses the start line.

import { buildTrack, nearestSample, TRACK_DEFS } from './tracks.js';
import { CAR_DEFS, RIVAL_DEFS, createCar, stepCar, CAR_LEN } from './physics.js';
import { createRival, stepRival } from './ai.js';
import { driveInput, clearPressed } from './input.js';
import { createAudio } from './audio.js';
import { carCardRect, trackCardRect, modeButtonRect } from './render.js';

export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 0];

export function createGame() {
  return {
    phase: 'menu',           // menu | countdown | racing | results
    menuStep: 'car',         // car | track | mode
    carIndex: 1,             // GARUDA S by default
    trackIndex: 0,
    modeIndex: 0,
    mode: 'championship',    // championship | single | trial
    modeLabel: 'KEJUARAAN',
    carDefs: CAR_DEFS,
    trackDefs: TRACK_DEFS,
    track: null,
    cars: [],
    rivals: [],
    player: null,
    raceTime: 0,
    countdownT: 3,
    banner: null,
    messages: [],
    skids: [],
    particles: [],
    cam: { x: 0, y: 0 },
    standings: [],
    champRace: 0,
    champDone: false,
    frozen: false,           // screenshot mode: render one fixed frame
    time: 0,
    audio: createAudio(),
    input: null,
    paused: false,
    shotMode: null,
    pointsFor(i) { return this.mode === 'championship' ? (POINTS[i] ?? 0) : 0; },
  };
}

export function pointsFor(game, placeIndex) {
  return game.mode === 'championship' ? (POINTS[placeIndex] ?? 0) : 0;
}

// --- race setup --------------------------------------------------------------
function gridSpots(track) {
  // Two columns behind the start line, player at the back of the grid.
  const spots = [];
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -55 : 55;
    const back = 70 + row * 64;
    spots.push({ back, lateral: col });
  }
  return spots;
}

export function startRace(game, trackIndex, mode) {
  const def = TRACK_DEFS[trackIndex];
  const track = buildTrack(def);
  game.track = track;
  game.trackIndex = trackIndex;
  game.mode = mode;
  game.modeLabel = mode === 'championship' ? 'KEJUARAAN' : mode === 'single' ? 'BALAPAN TUNGGAL' : 'TIME TRIAL';
  game.raceTime = 0;
  game.messages = [];
  game.skids = [];
  game.particles = [];
  game.banner = null;
  game.champDone = false;
  game.cars = [];
  game.rivals = [];
  const spots = gridSpots(track);
  const startSample = 0;
  // Player starts last (9th) so the race is a fight forward.
  const playerDef = CAR_DEFS[game.carIndex];
  const player = createCar(playerDef, track, startSample, spots[8].lateral, true);
  // Nudge the player back along the track behind the line.
  backUp(player, track, spots[8].back);
  player.name = 'KAMU';
  game.player = player;
  game.cars.push(player);
  const rivalCount = mode === 'trial' ? 0 : 8;
  for (let i = 0; i < rivalCount; i++) {
    const rd = RIVAL_DEFS[i];
    const car = createCar({ ...rd, top: 1500 + rd.skill * 220, accel: 880, grip: 0.90, drift: 0.5, body: rd.body }, track, startSample, spots[i].lateral, false);
    backUp(car, track, spots[i].back);
    car.name = rd.name;
    const brain = createRival(rd, track, startSample, spots[i].lateral, i + 1);
    game.rivals.push({ car, brain });
    game.cars.push(car);
  }
  // Championship standings start empty on race 1.
  if (mode === 'championship' && game.champRace === 0) {
    game.standings = [{ name: 'KAMU', pts: 0, isPlayer: true }];
    for (const rd of RIVAL_DEFS) game.standings.push({ name: rd.name, pts: 0, isPlayer: false });
  }
  game.phase = 'countdown';
  game.countdownT = 3.0;
  game.audio.ensure();
  game.audio.countdown();
}

function backUp(car, track, metres) {
  // Move the car `metres` back along the centreline from sample 0.
  const step = track.length / track.count;
  const steps = Math.round(metres / step);
  const idx = (((0 - steps) % track.count) + track.count) % track.count;
  const s = track.samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  const lat = car.lat;
  car.x = s.x + nx * lat;
  car.y = s.y + ny * lat;
  car.angle = s.angle;
  car.sample = idx;
}

// --- per-frame update ----------------------------------------------------------
export function updateGame(game, dt) {
  game.time += dt;
  if (game.frozen) return;
  if (game.phase === 'countdown') {
    game.countdownT -= dt;
    if (game.countdownT <= 0) {
      game.phase = 'racing';
      game.banner = { text: 'GO!', color: '#37d67a', life: 1.2 };
      for (const c of game.cars) { c.lapStart = 0; }
    }
    return;
  }
  if (game.phase !== 'racing') return;
  if (game.paused) return;

  game.raceTime += dt;
  const track = game.track;
  const input = game.input;

  // Player.
  const p = game.player;
  const din = driveInput(input);
  p.braking = din.brake > 0;
  stepCar(p, din, dt, track, null);
  emitCarEffects(game, p, dt);

  // Rivals.
  for (const { car, brain } of game.rivals) {
    stepRival(car, brain, track, p, game.cars, dt);
    emitCarEffects(game, car, dt);
  }

  // Car-to-car bumps: push apart, trade a little speed, spark.
  for (let i = 0; i < game.cars.length; i++) {
    for (let j = i + 1; j < game.cars.length; j++) {
      const a = game.cars[i];
      const b = game.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_LEN * 0.72;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const av = a.vx * nx + a.vy * ny;
        const bv = b.vx * nx + b.vy * ny;
        const swap = (av - bv) * 0.4;
        a.vx -= nx * swap; a.vy -= ny * swap;
        b.vx += nx * swap; b.vy += ny * swap;
        if (Math.abs(swap) > 60) {
          a.scrape = 1; b.scrape = 1;
          spawnSparks(game, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
      }
    }
  }

  // Laps + checkpoints + finish.
  for (const c of game.cars) {
    updateLap(game, c);
  }
  // Ranking progress: lap count dominates, then distance along the track.
  for (const c of game.cars) {
    const near = nearestSample(track, c.x, c.y, c.sample);
    c.progress = (c.lap - 1) * track.length + near.along;
  }
  // Position changes worth announcing for the player.
  const ranked = [...game.cars].sort((a, b) => b.progress - a.progress);
  const pos = ranked.indexOf(p) + 1;
  if (pos !== game.lastPos) {
    if (game.lastPos !== undefined && pos < game.lastPos) {
      addMessage(game, `NAIK KE P${pos}!`, '#37d67a');
    }
    game.lastPos = pos;
  }

  // Banner + message lifetimes.
  if (game.banner) {
    game.banner.life -= dt * 0.8;
    if (game.banner.life <= 0) game.banner = null;
  }
  for (const m of game.messages) m.life -= dt * 0.45;
  game.messages = game.messages.filter((m) => m.life > 0);
  for (const s of game.skids) s.life -= dt * 0.02;
  game.skids = game.skids.filter((s) => s.life > 0.05);
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);

  // Audio follows the player.
  game.audio.update(p.speed, p.drifting, p.boosting, true);

  // Finish: when the player finishes, let the field settle, then results.
  if (p.finished && !game.resultsAt) {
    game.resultsAt = game.raceTime + 2.5;
    game.audio.jingle();
  }
  if (game.resultsAt && game.raceTime >= game.resultsAt) {
    finishRace(game);
  }
}

function emitCarEffects(game, car, dt) {
  // Skid marks + smoke while drifting.
  if (car.drifting && car.speed > 300) {
    const bx = car.x - Math.cos(car.angle) * 18;
    const by = car.y - Math.sin(car.angle) * 18;
    const px = Math.cos(car.angle + Math.PI / 2);
    const py = Math.sin(car.angle + Math.PI / 2);
    for (const side of [-1, 1]) {
      const wx = bx + px * side * 10;
      const wy = by + py * side * 10;
      const last = car._lastSkid;
      if (last) game.skids.push({ x1: last.x, y1: last.y, x2: wx, y2: wy, life: 1 });
      car._lastSkid = { x: wx, y: wy };
    }
    if (Math.random() < 0.6) {
      game.particles.push({
        x: bx + (Math.random() - 0.5) * 20, y: by + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        size: 8 + Math.random() * 10, life: 0.7, max: 0.7, color: 'rgba(220,220,225,0.8)',
      });
    }
    // Drifting builds the score feed in chunks.
    if (car.isPlayer && car.driftScore > 0 && Math.floor(car.driftScore / 150) > Math.floor((car._driftShown || 0) / 150)) {
      car._driftShown = car.driftScore;
      addMessage(game, `DRIFT +${Math.floor(car.driftScore)}`, '#7ad7ff');
    }
  } else {
    car._lastSkid = null;
  }
  if (car.boosting && Math.random() < 0.8) {
    game.particles.push({
      x: car.x - Math.cos(car.angle) * 26, y: car.y - Math.sin(car.angle) * 26,
      vx: -Math.cos(car.angle) * 120, vy: -Math.sin(car.angle) * 120,
      size: 6 + Math.random() * 8, life: 0.4, max: 0.4, color: '#ff9d00',
    });
  }
  if (car.onPad && car.isPlayer && !car._padMsg) {
    car._padMsg = true;
    addMessage(game, 'BOOST PAD!', '#00e5ff');
    setTimeout(() => { car._padMsg = false; }, 1500);
  }
  if (car.inPuddle && car.isPlayer && !car._puddleMsg) {
    car._puddleMsg = true;
    addMessage(game, 'GENANGAN! GRIP HILANG', '#4dc3ff');
    setTimeout(() => { car._puddleMsg = false; }, 2000);
  }
}

function spawnSparks(game, x, y) {
  for (let i = 0; i < 8; i++) {
    game.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300,
      size: 3 + Math.random() * 3, life: 0.35, max: 0.35, color: '#ffd94d',
    });
  }
}

function addMessage(game, text, color) {
  game.messages.push({ text, color, life: 1 });
  if (game.messages.length > 5) game.messages.shift();
}

function updateLap(game, car) {
  const track = game.track;
  const totalLaps = track.def.laps;
  // Checkpoint order: sample index must pass the next checkpoint in turn.
  const nextCp = track.checkpoints[car.nextCheckpoint % track.checkpoints.length];
  const idx = car.sample;
  const cpDist = (nextCp - idx + track.count) % track.count;
  if (cpDist < 14) {
    car.nextCheckpoint++;
  }
  // Start line crossing: sample wrapped from the end back to the start
  // after all 12 checkpoints were passed.
  if (car.nextCheckpoint >= track.checkpoints.length) {
    const wrapped = car._prevSample > track.count * 0.9 && idx < track.count * 0.1;
    if (wrapped && !car.finished) {
      const lapTime = game.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = game.raceTime;
      car.nextCheckpoint = 0;
      car.lap++;
      if (car.isPlayer) {
        if (car.lap > totalLaps) {
          car.finished = true;
          car.finishTime = game.raceTime;
          game.banner = { text: 'FINISH!', color: '#ffe27a', life: 2 };
        } else if (car.lap === totalLaps) {
          game.banner = { text: 'LAP TERAKHIR!', color: '#ff5c8a', life: 1.6 };
          addMessage(game, `LAP TERAKHIR — ${fmtLap(lapTime)}`, '#ff5c8a');
        } else {
          addMessage(game, `LAP ${car.lap} — ${fmtLap(lapTime)}`, '#ffffff');
        }
      } else if (car.lap > totalLaps && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime + (car.progress - game.player.progress) / 400;
      }
    }
  }
  car._prevSample = idx;
}

function fmtLap(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function finishRace(game) {
  game.phase = 'results';
  game.resultsAt = null;
  // Award championship points by finishing order.
  const ranked = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  if (game.mode === 'championship') {
    ranked.forEach((c, i) => {
      const row = game.standings.find((s) => s.name === c.name);
      if (row) row.pts += POINTS[i] ?? 0;
    });
    game.champRace++;
    if (game.champRace >= 3) game.champDone = true;
  }
  game.audio.update(0, false, false, false);
}

// --- menu input ---------------------------------------------------------------
function hitRect(input, r) {
  return input.mouse.clicked && input.mouse.clickX >= r.x && input.mouse.clickX <= r.x + r.w &&
    input.mouse.clickY >= r.y && input.mouse.clickY <= r.y + r.h;
}

export function updateMenu(game) {
  const input = game.input;
  const pr = input.pressed;
  if (game.menuStep === 'car') {
    if (pr['ArrowLeft']) game.carIndex = (game.carIndex + CAR_DEFS.length - 1) % CAR_DEFS.length;
    if (pr['ArrowRight']) game.carIndex = (game.carIndex + 1) % CAR_DEFS.length;
    game.carDefs.forEach((_, i) => {
      if (hitRect(input, carCardRect(i))) game.carIndex = i;
    });
    if (pr['Enter']) game.menuStep = 'track';
  } else if (game.menuStep === 'track') {
    if (pr['ArrowLeft']) game.trackIndex = (game.trackIndex + TRACK_DEFS.length - 1) % TRACK_DEFS.length;
    if (pr['ArrowRight']) game.trackIndex = (game.trackIndex + 1) % TRACK_DEFS.length;
    game.trackDefs.forEach((_, i) => {
      if (hitRect(input, trackCardRect(i))) game.trackIndex = i;
    });
    if (pr['Backspace']) game.menuStep = 'car';
    if (pr['Enter']) game.menuStep = 'mode';
  } else if (game.menuStep === 'mode') {
    if (pr['ArrowLeft']) game.modeIndex = (game.modeIndex + 2) % 3;
    if (pr['ArrowRight']) game.modeIndex = (game.modeIndex + 1) % 3;
    for (let i = 0; i < 3; i++) {
      if (hitRect(input, modeButtonRect(i))) game.modeIndex = i;
    }
    if (pr['Backspace']) game.menuStep = 'track';
    if (pr['Enter']) {
      const mode = game.modeIndex === 0 ? 'championship' : game.modeIndex === 1 ? 'single' : 'trial';
      game.champRace = 0;
      startRace(game, game.trackIndex, mode);
    }
  }
}

export function updateResults(game) {
  const pr = game.input.pressed;
  if (pr['Enter']) {
    if (game.mode === 'championship' && !game.champDone) {
      // Next race of the championship: next track in rotation.
      const nextTrack = (game.trackIndex + 1) % TRACK_DEFS.length;
      startRace(game, nextTrack, 'championship');
    } else {
      game.champRace = 0;
      startRace(game, game.trackIndex, game.mode);
    }
  }
  if (pr['Escape']) {
    game.phase = 'menu';
    game.menuStep = 'car';
  }
}

export function handleGlobalKeys(game) {
  const pr = game.input.pressed;
  if (pr['KeyM']) game.audio.toggleMute();
  if (game.phase === 'racing' || game.phase === 'countdown') {
    if (pr['KeyP']) game.paused = !game.paused;
    if (pr['KeyR']) startRace(game, game.trackIndex, game.mode);
    if (pr['Escape']) {
      game.phase = 'menu';
      game.menuStep = 'car';
      game.paused = false;
    }
  }
  clearPressed(game.input);
}
