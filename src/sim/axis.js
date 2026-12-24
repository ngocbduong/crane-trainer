// One horizontal axis: a speed-controlled drive with a load hanging below it.
// State: x position, v speed, ref ramped speed reference, th sway angle (positive = load ahead), w sway rate.

import { CRANE, G } from "./config.js";

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export const createAxis = (x) => ({ x, v: 0, ref: 0, th: 0, w: 0 });

/**
 * State feedback placing the closed-loop poles at -p and at the pendulum's own frequency with damping zeta.
 * For x'' = a and th'' = -(a + g th) / L the pole placement reduces to these three gains.
 */
export function antiSwayGains(length) {
  const wn = Math.sqrt(G / length);
  const zeta = 0.7;
  const p = 0.7 * wn;
  return { speed: p, angle: 2 * zeta * wn * p * length, rate: 2 * zeta * wn * length };
}

function driveAcceleration(axis, rampRate, length, { antiSway, braking }, dt) {
  if (braking) return clamp(-axis.v / dt, CRANE.brakeDecel);
  const error = axis.ref - axis.v;
  if (!antiSway) return clamp(4 * error, CRANE.driveLimit);
  const k = antiSwayGains(length);
  // While the reference ramps, the load should trail by a steady angle; only deviations from it are corrected
  const trail = axis.th + rampRate / G;
  return clamp(rampRate + k.speed * error + k.angle * trail + k.rate * axis.w, CRANE.driveLimit);
}

/** Advances `axis` in place. `length` is the pendulum length, `lengthRate` how fast it grows. */
export function stepAxis(axis, target, range, length, lengthRate, mode, dt) {
  const ramp = CRANE.driveRamp * dt;
  const change = mode.braking ? 0 : clamp(target - axis.ref, ramp);
  axis.ref = mode.braking ? 0 : axis.ref + change;

  let a = driveAcceleration(axis, change / dt, length, mode, dt);
  let v = axis.v + a * dt;
  const x = axis.x + v * dt;
  if (x < range.min || x > range.max) {
    axis.x = Math.max(range.min, Math.min(range.max, x));
    v = 0;
    a = clamp(-axis.v / dt, CRANE.brakeDecel); // end buffers absorb the rest of the stop
    axis.ref = 0;
  } else {
    axis.x = x;
  }
  axis.v = v;

  axis.w += (-(G * Math.sin(axis.th) + a * Math.cos(axis.th) + 2 * lengthRate * axis.w) / length
    - CRANE.swayDamping * axis.w) * dt;
  axis.th += axis.w * dt;
}

/** Where the drive comes to rest if every direction button is released now. */
export function predictRest(axis, range, length, mode) {
  const ghost = { ...axis };
  const dt = 1 / 50;
  const samples = [];
  for (let i = 0; i < 700; i++) {
    stepAxis(ghost, 0, range, length, 0, mode, dt);
    samples.push(ghost.x);
    if (Math.abs(ghost.v) + Math.abs(ghost.w) + Math.abs(ghost.th) < 1e-3) return ghost.x;
  }
  const tail = samples.slice(-300);
  return tail.reduce((sum, x) => sum + x, 0) / tail.length;
}
