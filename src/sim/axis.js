// One horizontal axis: a speed-controlled drive with a load hanging below it.
// State: x position, v speed, ref ramped speed reference, th sway angle (positive = load ahead), w sway rate,
// clock and log the recent references, which input shaping repeats, idle the time since the button was
// released, follow the slow speed with which the measured crane then follows the load.

import { CRANE, G } from "./config.js";

const LOG_TIME = 5; // s, longer than half a sway period on the longest rope

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

/** `name` is "bridge" or "trolley": the measured crane treats them differently. */
export const createAxis = (x, name = "bridge") => ({ name, x, v: 0, ref: 0, th: 0, w: 0, clock: 0, log: [], idle: Infinity, follow: 0 });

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

function remember(axis, dt) {
  axis.clock += dt;
  axis.log.push({ time: axis.clock, ref: axis.ref });
  // Trimmed in batches: cheaper than shifting the array every step
  if (axis.log.length > 2000) axis.log = axis.log.filter(({ time }) => time > axis.clock - LOG_TIME);
}

/** The speed reference `ago` seconds back; before the log starts the crane stood still. */
export function pastReference({ log, clock }, ago) {
  let low = 0;
  let high = log.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (log[middle].time <= clock - ago + 1e-9) low = middle + 1;
    else high = middle;
  }
  return low ? log[low - 1].ref : 0;
}

/** Input shaping: half of every command now, half of it half a sway period later, so the two swings cancel. */
function shapedReference(axis, length) {
  return (axis.ref + pastReference(axis, Math.PI * Math.sqrt(length / G))) / 2;
}

/** Once a shaped stop is commanded in full, the crane moves slowly with the load for some seconds, which damps the swing. */
function followLoad(axis, length, drive, dt) {
  const { gain, time } = drive.follow[axis.name];
  const wanted = axis.idle < time ? gain * axis.th * Math.sqrt(G * length) : 0;
  axis.follow += clamp(wanted - axis.follow, drive.ramp * dt);
  return axis.follow;
}

function driveAcceleration(axis, rampRate, length, { antiSway, braking, drive }, dt) {
  if (braking) return clamp(-axis.v / dt, CRANE.brakeDecel);
  if (drive.control === "shaping") {
    let command = antiSway ? shapedReference(axis, length * drive.shaperLength) : axis.ref;
    if (antiSway && Math.abs(command) < 1e-9) command = followLoad(axis, length, drive, dt);
    else axis.follow = 0;
    return clamp((command - axis.v) / drive.lag, CRANE.driveLimit);
  }
  const error = axis.ref - axis.v;
  if (!antiSway) return clamp(4 * error, CRANE.driveLimit);
  const k = antiSwayGains(length);
  // While the reference ramps, the load should trail by a steady angle; only deviations from it are corrected
  const trail = axis.th + rampRate / G;
  return clamp(rampRate + k.speed * error + k.angle * trail + k.rate * axis.w, CRANE.driveLimit);
}

/** Advances `axis` in place. `length` is the pendulum length, `lengthRate` how fast it grows. */
export function stepAxis(axis, target, range, length, lengthRate, mode, dt) {
  const ramp = mode.drive.ramp * dt;
  const change = mode.braking ? 0 : clamp(target - axis.ref, ramp);
  axis.ref = mode.braking ? 0 : axis.ref + change;
  if (mode.braking) {
    // Nothing left to repeat or to follow once the crane is started again
    axis.log = [];
    axis.idle = Infinity;
    axis.follow = 0;
  } else {
    remember(axis, dt);
    axis.idle = target === 0 ? axis.idle + dt : 0;
  }

  let a = driveAcceleration(axis, change / dt, length, mode, dt);
  let v = axis.v + a * dt;
  const x = axis.x + v * dt;
  if (x < range.min || x > range.max) {
    axis.x = Math.max(range.min, Math.min(range.max, x));
    v = 0;
    a = clamp(-axis.v / dt, CRANE.brakeDecel); // end buffers absorb the rest of the stop
    axis.ref = 0;
    axis.log = [];
    axis.follow = 0;
  } else {
    axis.x = x;
  }
  axis.v = v;

  axis.w += (-(G * Math.sin(axis.th) + a * Math.cos(axis.th) + 2 * lengthRate * axis.w) / length
    - CRANE.swayDamping * axis.w) * dt;
  axis.th += axis.w * dt;
}

/**
 * What happens if every direction button is released now: `x` is where the drive comes to rest,
 * `end` is the range the hanging load still swings through once the drive has stopped, and `path` the
 * range it passes on the way there. With anti-sway the load can go past `end` and come back.
 */
export function predictStop(axis, range, length, mode) {
  const ghost = { ...axis, log: [...axis.log] };
  const dt = 1 / 50;
  const drive = [];
  const load = [axis.x + length * Math.sin(axis.th)];
  let stopped = 0; // first sample after the drive last moved
  let settled = false;
  for (let i = 0; i < 700 && !settled; i++) {
    stepAxis(ghost, 0, range, length, 0, mode, dt);
    drive.push(ghost.x);
    load.push(ghost.x + length * Math.sin(ghost.th));
    if (Math.abs(ghost.v) > 0.01) stopped = i + 1;
    settled = Math.abs(ghost.v) + Math.abs(ghost.w) + Math.abs(ghost.th) < 1e-3;
  }
  const tail = drive.slice(-300);
  const x = settled ? ghost.x : tail.reduce((sum, value) => sum + value, 0) / tail.length;
  const extent = (positions) => [Math.min(...positions), Math.max(...positions)];
  return { x, end: extent(load.slice(Math.min(stopped + 1, load.length - 1))), path: extent(load) };
}
