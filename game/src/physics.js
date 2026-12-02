// MONSOON GP — arcade car physics.
// One job: move a car believably on (and off) the track. Engine force along
// the nose, steering that bites harder the slower you go, lateral grip that
// bleeds away when you handbrake-drift, and a track that punishes you for
// leaving it. Speeds are world units per second; 1 unit ≈ 1 cm on the road,
// so 1,600 u/s ≈ 160 km/h on the speedo (x0.1).

import { nearestSample, sampleAhead, maxCurvatureAhead } from './tracks.js';

export const CAR_DEFS = [
  // name, colour, accent, topSpeed, accel, grip, drift, silhouette
  { name: 'KANCIL K-1',   color: '#ffcf3f', accent: '#1c1c22', top: 1560, accel: 980, grip: 0.94, drift: 0.55, body: 'dart' },
  { name: 'GARUDA S',     color: '#e33f2e', accent: '#f5f0e6', top: 1650, accel: 900, grip: 0.90, drift: 0.50, body: 'gt' },
  { name: 'KOMODO GT',    color: '#2e7fd6', accent: '#dfe9ff', top: 1780, accel: 820, grip: 0.86, drift: 0.46, body: 'muscle' },
  { name: 'MERAK R',      color: '#19b8a6', accent: '#082723', top: 1620, accel: 940, grip: 0.88, drift: 0.72, body: 'dart' },
  { name: 'ELANG X',      color: '#f2f2f2', accent: '#c81e3a', top: 1850, accel: 760, grip: 0.84, drift: 0.42, body: 'f1' },
  { name: 'BADAK B',      color: '#7a5cff', accent: '#efeaff', top: 1500, accel: 1050, grip: 0.97, drift: 0.38, body: 'muscle' },
];

export const RIVAL_DEFS = [
  { name: 'RANI',    color: '#ff5c8a', skill: 1.00, body: 'gt' },
  { name: 'BIMO',    color: '#ff8c1a', skill: 0.98, body: 'muscle' },
  { name: 'SARI',    color: '#37d67a', skill: 0.96, body: 'dart' },
  { name: 'DEDI',    color: '#c9a227', skill: 0.94, body: 'gt' },
  { name: 'MAYA',    color: '#8a5cff', skill: 0.93, body: 'f1' },
  { name: 'AGUS',    color: '#4dc3ff', skill: 0.91, body: 'dart' },
  { name: 'LESTARI', color: '#ff6b4a', skill: 0.90, body: 'muscle' },
  { name: 'JOKO',    color: '#a8b8c8', skill: 0.88, body: 'gt' },
];

const CAR_LEN = 46;
const CAR_WID = 22;

export function createCar(def, track, startIndex, lateralOffset, isPlayer) {
  const s = track.samples[startIndex];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  return {
    def,
    isPlayer: !!isPlayer,
    x: s.x + nx * lateralOffset,
    y: s.y + ny * lateralOffset,
    angle: s.angle,
    vx: 0, vy: 0,
    speed: 0,           // forward speed along the nose
    steer: 0,           // smoothed steering angle
    drifting: false,
    driftTime: 0,
    driftScore: 0,
    boost: 0,           // 0..100 boost meter
    boosting: false,
    offTrack: false,
    inPuddle: false,
    onPad: false,
    sample: startIndex,
    lat: lateralOffset,
    lap: 1,
    nextCheckpoint: 1,  // checkpoints passed in order; 0 is the start line
    progress: 0,        // lap * trackLength + along (for ranking)
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    finished: false,
    finishTime: 0,
    smoke: 0,
    scrape: 0,
  };
}

/** One physics step. `input` = {throttle 0..1, brake 0..1, steer -1..1, handbrake bool}. */
export function stepCar(car, input, dt, track, world) {
  const def = car.def;
  const halfW = track.def.width / 2;
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.lat = near.lat;
  car.offTrack = Math.abs(near.lat) > halfW - 14;
  const deepOff = Math.abs(near.lat) > halfW + 260;

  // --- puddles: standing water steals grip and tugs the nose ---
  car.inPuddle = false;
  for (const p of track.def.puddles) {
    const d = Math.hypot(car.x - p.x, car.y - p.y);
    if (d < p.r) { car.inPuddle = true; break; }
  }
  // --- boost pads: a glowing strip on the straight ---
  car.onPad = false;
  for (const b of track.def.boosts) {
    const dx = car.x - b.x;
    const dy = car.y - b.y;
    const along = Math.cos(b.angle) * dx + Math.sin(b.angle) * dy;
    const across = -Math.sin(b.angle) * dx + Math.cos(b.angle) * dy;
    if (Math.abs(along) < 90 && Math.abs(across) < halfW - 20) { car.onPad = true; break; }
  }

  // --- steering: quick at low speed, measured at full speed ---
  const speedAbs = Math.hypot(car.vx, car.vy);
  const steerAuthority = 3.4 / (1 + speedAbs / 1600);
  const targetSteer = input.steer * steerAuthority;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);

  // --- grip: handbrake or a hard turn at speed breaks the rear loose ---
  const hardTurn = Math.abs(input.steer) > 0.7 && speedAbs > 700;
  const wantDrift = input.handbrake || hardTurn;
  const gripBase = car.offTrack ? 0.45 : 1;
  const puddleGrip = car.inPuddle ? 0.55 : 1;
  const grip = def.grip * gripBase * puddleGrip * (wantDrift ? (1 - def.drift) : 1);
  car.drifting = wantDrift && speedAbs > 420;
  if (car.drifting) {
    car.driftTime += dt;
    car.driftScore += dt * speedAbs * 0.02;
    car.boost = Math.min(100, car.boost + dt * 26);
    car.smoke = 1;
  } else {
    car.driftTime = 0;
    car.smoke = Math.max(0, car.smoke - dt * 3);
  }

  // --- engine / brakes ---
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const fwdSpeed = car.vx * forwardX + car.vy * forwardY;
  const topSpeed = def.top * (car.offTrack ? 0.55 : 1) * (car.inPuddle ? 0.8 : 1);
  let accel = 0;
  if (input.throttle > 0 && fwdSpeed < topSpeed) accel += def.accel * input.throttle;
  if (input.brake > 0) {
    accel -= (fwdSpeed > 30 ? 1500 : 700) * input.brake; // brake, then reverse
  }
  if (car.onPad) accel += 900;
  if (car.boosting) accel += 1100;
  // Rolling drag + air drag keep the top speed honest.
  accel -= fwdSpeed * 0.12 + Math.sign(fwdSpeed) * fwdSpeed * fwdSpeed * 0.00012;
  car.vx += forwardX * accel * dt;
  car.vy += forwardY * accel * dt;

  // --- steering rotates the velocity; grip kills the sideways slide ---
  const latX = -forwardY;
  const latY = forwardX;
  const latSpeed = car.vx * latX + car.vy * latY;
  const gripKill = Math.min(1, dt * (car.drifting ? 2.2 : 9.5) * grip);
  car.vx -= latX * latSpeed * gripKill;
  car.vy -= latY * latSpeed * gripKill;
  // The nose turns with the steering; the velocity follows the nose through
  // grip. A gentle pull of the nose toward the velocity — only when the
  // driver is not steering — settles the car straight on the straights and
  // out of a slide. It must never fight the steering: a strong pull here
  // made the car turn in a 2,500-unit radius and run off every corner.
  const velAngle = Math.atan2(car.vy, car.vx);
  if (speedAbs > 60 && Math.abs(car.steer) < 0.25) {
    let dA = velAngle - car.angle;
    while (dA > Math.PI) dA -= 2 * Math.PI;
    while (dA < -Math.PI) dA += 2 * Math.PI;
    car.angle += dA * Math.min(1, dt * 1.5);
  }
  car.angle += car.steer * dt * Math.min(1, speedAbs / 500) * (fwdSpeed < 0 ? -1 : 1) * (car.drifting ? 1.5 : 1);

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // --- soft wall: deep off-track gets pushed back toward the road ---
  if (deepOff) {
    const s = track.samples[car.sample];
    const toRoadX = s.x - car.x;
    const toRoadY = s.y - car.y;
    const d = Math.hypot(toRoadX, toRoadY) || 1;
    car.vx += (toRoadX / d) * 500 * dt;
    car.vy += (toRoadY / d) * 500 * dt;
  }

  // --- boost: spend the meter for a surge ---
  if (car.boost >= 100 && !car.boosting && input.boost) {
    car.boosting = true;
    car.boost = 0;
    car.boostTimer = 1.6;
  }
  if (car.boosting) {
    car.boostTimer -= dt;
    if (car.boostTimer <= 0) car.boosting = false;
  }
  car.scrape = Math.max(0, car.scrape - dt * 2);
  return car;
}

/** Corner speed target from the curvature ahead — braking early wins. */
export function cornerTargetSpeed(track, car, lookAheadMetres) {
  const curv = maxCurvatureAhead(track, car.sample, lookAheadMetres);
  if (curv <= 0.0004) return 99999;
  // v = sqrt(a_lat / curvature); a_lat ≈ 1400 u/s^2 on tarmac.
  return Math.sqrt(1400 / curv);
}

/** Where the car should aim: a point ahead on its racing line. */
export function lineTarget(track, car, aheadMetres, lateralOffset) {
  const p = sampleAhead(track, car.sample, aheadMetres);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return { x: p.x + nx * lateralOffset, y: p.y + ny * lateralOffset, angle: p.angle };
}

export { CAR_LEN, CAR_WID };
