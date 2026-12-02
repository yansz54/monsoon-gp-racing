// MONSOON GP — rival drivers.
// Each rival follows the racing line, brakes for the corner ahead, drifts
// the hairpins a little, and rubber-bands gently so the field stays close
// for a whole race: a rival 400 m behind gains ~6% pace, one 400 m ahead
// loses ~5%. Rivals also jostle: they keep a personal line offset and
// steer around the car directly ahead instead of piling into it.

import { stepCar, cornerTargetSpeed, lineTarget } from './physics.js';

export function createRival(def, track, startIndex, lateralOffset, seed) {
  void track; void startIndex;
  return {
    def,
    rival: true,
    seed,
    lineOffset: lateralOffset,
    baseOffset: lateralOffset,
    wobble: 0,
    // The physics car is created by game.js; this holds the driver's brain.
    think: 0,
  };
}

/** Decide one rival's inputs for this step. Returns {throttle, brake, steer, handbrake, boost}. */
export function rivalInput(rivalCar, rival, track, player, cars, dt) {
  rival.think -= dt;
  const def = rivalCar.def;
  const speed = rivalCar.speed;

  // Look ahead further the faster we go; brake for the corner we can see.
  const look = 90 + speed * 0.22;
  const target = cornerTargetSpeed(track, rivalCar, look) * def.skill;
  // Rubber-band: stay within a few seconds of the player.
  const gap = (player.progress - rivalCar.progress) / 100; // metres-ish
  const band = 1 + Math.max(-0.05, Math.min(0.06, gap * 0.00015));
  const wantSpeed = Math.min(target * band, def.top * def.skill * band);

  // Aim at the racing line, but drift wide/narrow with a slow wobble so no
  // two rivals take exactly the same line through a corner.
  if (rival.think <= 0) {
    rival.think = 0.4 + Math.random() * 0.4;
    rival.wobble = (Math.random() - 0.5) * 50;
  }
  let lateral = rival.baseOffset + rival.wobble;

  // Don't ram the car ahead: if someone is close in front, offset sideways.
  for (const other of cars) {
    if (other === rivalCar || other.finished) continue;
    const dx = other.x - rivalCar.x;
    const dy = other.y - rivalCar.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 130 && dist > 1) {
      const fwd = Math.cos(rivalCar.angle) * dx + Math.sin(rivalCar.angle) * dy;
      if (fwd > 0) {
        const side = -Math.sin(rivalCar.angle) * dx + Math.cos(rivalCar.angle) * dy;
        lateral += side > 0 ? -70 : 70;
      }
    }
  }

  // Keep the racing line on the tarmac: the road is 230 wide, the car 22.
  lateral = Math.max(-70, Math.min(70, lateral));

  const aim = lineTarget(track, rivalCar, Math.max(60, speed * 0.28), lateral);
  const dx = aim.x - rivalCar.x;
  const dy = aim.y - rivalCar.y;
  const wantAngle = Math.atan2(dy, dx);
  let dA = wantAngle - rivalCar.angle;
  while (dA > Math.PI) dA -= 2 * Math.PI;
  while (dA < -Math.PI) dA += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, dA * 2.2));

  // Brake when the corner ahead is slower than us. Never brake just because
  // the aim point is off our nose — that stalls the car whenever it runs
  // wide; steering alone brings it back to the line.
  const brake = speed > wantSpeed * 1.04 ? 1 : 0;
  const throttle = brake ? 0 : 1;
  // A skilled rival drifts the hairpin: handbrake when the corner is tight
  // and we carry too much speed into it.
  const handbrake = Math.abs(dA) > 0.75 && speed > 800 && def.skill > 0.92;
  const boost = rivalCar.boost >= 100 && speed > 500 && Math.abs(dA) < 0.2;
  return { throttle, brake, steer, handbrake, boost };
}

/** Run one rival's step. */
export function stepRival(rivalCar, rival, track, player, cars, dt) {
  const input = rivalInput(rivalCar, rival, track, player, cars, dt);
  stepCar(rivalCar, input, dt, track, null);
  return input;
}
