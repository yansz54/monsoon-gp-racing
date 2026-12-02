// MONSOON GP — deterministic screenshot scenes.
// `?shot=cover|start|finish|select` puts the game into a fixed, busy
// mid-action state: cars placed on the track at exact spots with exact
// speeds, skid marks and smoke laid down by hand, lap times and messages
// computed from the same numbers the HUD shows. No simulation runs — the
// frame is a real render of the game's own code, the same frame every run.

import { startRace } from './game.js';
import { nearestSample } from './tracks.js';
import { mulberry32 } from './render.js';

/** Recompute every car's progress (and the position tower) from its spot. */
function refreshProgress(game) {
  for (const c of game.cars) {
    const near = nearestSample(game.track, c.x, c.y, c.sample);
    c.sample = near.index;
    c.lat = near.lat;
    c.progress = (c.lap - 1) * game.track.length + near.along;
  }
}

function playerPosition(game) {
  const ranked = [...game.cars].sort((a, b) => b.progress - a.progress);
  return ranked.indexOf(game.player) + 1;
}

/** Put a car on the track at a sample, offset across the road, at speed. */
function placeCar(game, car, sampleIdx, lateral, speed) {
  const idx = (((sampleIdx % game.track.count) + game.track.count) % game.track.count);
  const s = game.track.samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.angle = s.angle;
  car.vx = Math.cos(s.angle) * speed;
  car.vy = Math.sin(s.angle) * speed;
  car.speed = speed;
  car.sample = sampleIdx;
  car.lat = lateral;
  car._prevSample = sampleIdx;
}

/** Skid marks + smoke trailing behind a drifting car. */
function laySkids(game, car) {
  const bx = car.x - Math.cos(car.angle) * 20;
  const by = car.y - Math.sin(car.angle) * 20;
  const px = Math.cos(car.angle + Math.PI / 2);
  const py = Math.sin(car.angle + Math.PI / 2);
  for (let k = 0; k < 5; k++) {
    const t = k * 26;
    const x1 = bx - Math.cos(car.angle) * t;
    const y1 = by - Math.sin(car.angle) * t;
    const x2 = bx - Math.cos(car.angle) * (t + 24);
    const y2 = by - Math.sin(car.angle) * (t + 24);
    for (const side of [-1, 1]) {
      game.skids.push({
        x1: x1 + px * side * 10, y1: y1 + py * side * 10,
        x2: x2 + px * side * 10, y2: y2 + py * side * 10, life: 1,
      });
    }
  }
  for (let i = 0; i < 7; i++) {
    game.particles.push({
      x: bx - Math.cos(car.angle) * (20 + i * 16) + (Math.random() - 0.5) * 60,
      y: by - Math.sin(car.angle) * (20 + i * 16) + (Math.random() - 0.5) * 60,
      vx: 0, vy: 0, size: 4 + Math.random() * 8,
      life: 0.7, max: 0.7, color: 'rgba(220,220,225,0.25)',
    });
  }
}

export function setupShot(game, name) {
  // Deterministic randomness for the whole scene.
  Math.random = mulberry32(20261203);
  if (name === 'select') {
    game.phase = 'menu';
    game.menuStep = 'track';
    game.trackIndex = 0;
    game.carIndex = 1;
    return;
  }
  if (name === 'start') {
    // Grid start under the lights; the tower shows the honest grid order.
    startRace(game, 0, 'single');
    game.phase = 'countdown';
    game.countdownT = 1.2;
    refreshProgress(game);
    return;
  }
  if (name === 'finish') {
    // Final straight, last lap: the player leads the pack onto the flag.
    // Spots are counted back from the start line, so they follow any track.
    startRace(game, 0, 'single');
    game.phase = 'racing';
    const n = game.track.count;
    const spots = [n - 2, n - 8, n - 12, n - 16, n - 20, n - 24, n - 28, n - 32, n - 36];
    const lats = [0, -55, 55, -70, 60, -40, 45, -60, 70];
    const speeds = [1520, 1490, 1470, 1450, 1430, 1410, 1390, 1370, 1350];
    game.cars.forEach((c, i) => {
      placeCar(game, c, spots[i], lats[i], speeds[i]);
      c.lap = 3;
      c.nextCheckpoint = 11;
      c.boost = 60 + i * 4;
    });
    game.player.lapTimes = [46.921, 47.812];
    game.player.bestLap = 46.921;
    game.raceTime = 141.3;
    game.player.boost = 100;
    game.banner = { text: 'FINISH!', color: '#ffe27a', life: 1 };
    refreshProgress(game);
    return;
  }
  // Default: cover — lap 2 of 3, mid-pack fight through the track's
  // tightest corner in the rain: the player drifts in P4 with a full boost
  // meter, three rivals ahead, five behind, smoke and skid marks on the road.
  startRace(game, 0, 'single');
  game.phase = 'racing';
  // Anchor the pack on the sharpest corner of the circuit, well away from
  // the start line so the spots never wrap around it.
  const track = game.track;
  let anchor = 60;
  let bestCurv = 0;
  for (let i = 40; i < track.count - 40; i++) {
    const c = Math.abs(track.samples[i].curv);
    if (c > bestCurv) { bestCurv = c; anchor = i; }
  }
  // Spots relative to the anchor: 3 rivals ahead of the player, 5 behind.
  const rel = [0, 12, 8, 4, -4, -8, -12, -16, -20];
  const lats = [45, -60, 55, -45, 60, -55, 50, -65, 40];
  const speeds = [980, 1010, 990, 1000, 960, 940, 930, 920, 900];
  game.cars.forEach((c, i) => {
    const idx = (((anchor + rel[i]) % track.count) + track.count) % track.count;
    placeCar(game, c, idx, lats[i], speeds[i]);
    c.lap = 2;
    c.nextCheckpoint = 7;
    c.boost = i === 0 ? 100 : 40 + i * 6;
    c.drifting = i === 0 || i === 3;
    c.driftScore = i === 0 ? 214 : 0;
    if (c.drifting) laySkids(game, c);
  });
  game.player.lapTimes = [47.812];
  game.player.bestLap = 47.812;
  game.raceTime = 96.4;
  refreshProgress(game);
  const pos = playerPosition(game);
  game.messages = [
    { text: 'DRIFT +214', color: '#7ad7ff', life: 1 },
    { text: 'BOOST PAD!', color: '#00e5ff', life: 1 },
    { text: `NAIK KE P${pos}!`, color: '#37d67a', life: 1 },
  ];
}
