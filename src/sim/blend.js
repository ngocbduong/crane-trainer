// Stop prediction for a crane with input shaping, from signals a real crane has: measured speed,
// rope length and the recent commands. It does not know how the simulated crane works inside.

import { pastReference } from "./axis.js";
import { G } from "./config.js";

const clampTo = (value, [low, high]) => Math.max(low, Math.min(high, value));
const halfPeriod = (length) => Math.PI * Math.sqrt(length / G);
const braking = (speed, ramp) => (speed * Math.abs(speed)) / (2 * ramp);

/** Travel after release from the measured speed only. */
export function simpleTravel(axis, length, antiSway, ramp) {
  return braking(axis.v, ramp) + (antiSway ? (axis.v * halfPeriod(length)) / 2 : 0);
}

/** Distance commanded during the last `ago` seconds. */
function commandedDistance({ log, clock }, ago) {
  let sum = 0;
  for (let i = log.length - 1; i > 0 && log[i].time > clock - ago; i--) {
    sum += log[i].ref * (log[i].time - Math.max(log[i - 1].time, clock - ago));
  }
  return sum;
}

/** Travel after release from the commands that are still to be carried out. */
export function shapingTravel(axis, length, ramp, { delay, lengthShare, correction }) {
  const lags = [delay, delay + halfPeriod(length * lengthShare)];
  const mean = (part) => (part(lags[0]) + part(lags[1])) / 2;
  const pending = mean((lag) => commandedDistance(axis, lag));
  const expectedSpeed = mean((lag) => pastReference(axis, lag));
  return braking(axis.ref, ramp) + pending + correction * (axis.v - expectedSpeed);
}

/**
 * Mean of both. If they disagree more than usual, the crane does not follow the commands and only
 * the measured speed is used.
 */
export function blendedTravel(axis, length, antiSway, { ramp, blend }) {
  const simple = simpleTravel(axis, length, antiSway, ramp);
  if (!antiSway) return simple;
  const gap = shapingTravel(axis, length, ramp, blend) - simple;
  return Math.abs(gap) <= blend.maxGap * halfPeriod(length) ? simple + gap / 2 : simple;
}

/** Same result as predictStop. The width of `end` was learned from earlier stops. */
export function predictBlendedStop(axis, range, length, { antiSway, drive }) {
  const x = clampTo(axis.x + blendedTravel(axis, length, antiSway, drive), [range.min, range.max]);
  const [fixed, perMetre] = antiSway ? drive.blend.widthOn : drive.blend.widthOff;
  const half = fixed + perMetre * length;
  const swing = length * Math.hypot(axis.th, axis.w * Math.sqrt(length / G)); // the load may swing back first
  const early = 1.15 * half; // damping takes about 15 % in the 10 s before the load is watched for `end`
  return { x, end: [x - half, x + half], path: [Math.min(axis.x - swing, x - early), Math.max(axis.x + swing, x + early)] };
}
