// Learns the numbers in DRIVES.measured.blend from simulated stops and tests them on other stops.
//   node tools/learn-blend.mjs
import { createAxis, stepAxis } from "../src/sim/axis.js";
import { blendedTravel, predictBlendedStop, shapingTravel, simpleTravel } from "../src/sim/blend.js";
import { DRIVES, G, STEP } from "../src/sim/config.js";

const drive = DRIVES.measured;
const range = { min: -1e4, max: 1e4 };
const ROPES = [[2.5, 5], [5, 10], [10, 16.5]]; // m
const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.ceil(q * values.length) - 1];
const halfPeriod = (length) => Math.PI * Math.sqrt(length / G);

/** Random button presses, then a release. */
function stops(count, seed, antiSway) {
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const length = 2.5 + 14 * random();
    const name = random() < 0.5 ? "bridge" : "trolley";
    const mode = { antiSway, braking: false, drive };
    const axis = createAxis(0, name);
    let left = 0;
    let press = 0;
    for (let t = 0; t < 15; t += STEP) {
      if ((left -= STEP) <= 0) {
        left = 0.5 + 5 * random();
        press = random() < 0.3 ? 0 : random() < 0.8 ? 1 : -1;
      }
      if (t > 14 && press === 0) press = 1;
      stepAxis(axis, press * drive[name], range, length, 0, mode, STEP);
    }
    const released = { ...axis, log: [...axis.log] };
    const load = [];
    for (let t = 0; t < 22; t += STEP) {
      stepAxis(axis, 0, range, length, 0, mode, STEP);
      load.push(axis.x + length * Math.sin(axis.th));
    }
    return { axis: released, length, travel: axis.x - released.x, load };
  });
}

/** Coordinate search; the cost limits the effect of single large misses. */
function learn(training) {
  const cost = (q) => training.reduce((sum, s) => sum + Math.min(0.5, Math.abs(shapingTravel(s.axis, s.length, drive.ramp, q) - s.travel)), 0);
  let best = { delay: 0.1, lengthShare: 1, correction: 0.5 };
  let lowest = cost(best);
  for (let step = 0.2; step > 0.004; ) {
    let better = false;
    for (const key of Object.keys(best)) for (const sign of [-1, 1]) {
      const next = { ...best, [key]: Math.max(0, best[key] + sign * step) };
      const value = cost(next);
      if (value < lowest) [best, lowest, better] = [next, value, true];
    }
    if (!better) step /= 2;
  }
  const gaps = training.map((s) => Math.abs(shapingTravel(s.axis, s.length, drive.ramp, best) - simpleTravel(s.axis, s.length, true, drive.ramp)) / halfPeriod(s.length));
  return { ...best, maxGap: quantile(gaps, 0.98) };
}

/** Farthest the load is from the predicted stop once the drive rests, the last 10 s. */
const reach = (s, travel) => Math.max(...s.load.slice(-10 / STEP).map((x) => Math.abs(x - s.axis.x - travel)));

/** Smallest line fixed + perMetre * length above 95 % of the points, for short, middle and long ropes alike. */
function width(points) {
  const groups = ROPES.map(([from, to]) => points.filter(([length]) => length >= from && length < to));
  let best = null;
  for (let perMetre = 0; perMetre < 0.08; perMetre += 0.0005) {
    const fixed = Math.max(0, ...groups.map((group) => quantile(group.map(([length, value]) => value - perMetre * length), 0.96)));
    const total = points.reduce((sum, [length]) => sum + fixed + perMetre * length, 0);
    if (!best || total < best.total) best = { total, line: [fixed, perMetre] };
  }
  return best.line;
}

const report = (name, errors) => console.log(`  ${name.padEnd(20)} median ${(100 * quantile(errors, 0.5)).toFixed(1)}  95 % ${(100 * quantile(errors, 0.95)).toFixed(1)}  max ${(100 * quantile(errors, 1)).toFixed(1)} cm`);
const training = { on: stops(900, 11, true), off: stops(900, 12, false) };
const blend = learn(training.on);
const learned = { ...drive, blend };
const travel = (s, on) => blendedTravel(s.axis, s.length, on, learned);
blend.widthOn = width(training.on.map((s) => [s.length, reach(s, travel(s, true))]));
blend.widthOff = width(training.off.map((s) => [s.length, reach(s, travel(s, false))]));
console.log("learned", JSON.stringify(blend, (_, v) => (typeof v === "number" ? Number(v.toFixed(4)) : v)));

for (const on of [true, false]) {
  const test = stops(600, on ? 21 : 22, on);
  console.log(`Anti-sway ${on ? "on" : "off"}, ${test.length} new stops, error of the crane's stop`);
  report("simple", test.map((s) => Math.abs(simpleTravel(s.axis, s.length, on, drive.ramp) - s.travel)));
  if (on) report("shaping", test.map((s) => Math.abs(shapingTravel(s.axis, s.length, drive.ramp, blend) - s.travel)));
  report("blend", test.map((s) => Math.abs(travel(s, on) - s.travel)));
  const [fixed, perMetre] = on ? blend.widthOn : blend.widthOff;
  for (const [from, to] of ROPES) {
    const part = test.filter((s) => s.length >= from && s.length < to);
    const zones = part.map((s) => [s, predictBlendedStop(s.axis, range, s.length, { antiSway: on, drive: learned })]);
    const inside = (positions, [low, high]) => positions.every((x) => x >= low && x <= high);
    const held = zones.filter(([s, { end }]) => inside(s.load.slice(-10 / STEP), end));
    const inPath = zones.filter(([s, { path }]) => inside(s.load, path));
    report(`blend, ${from}-${to} m`, part.map((s) => Math.abs(travel(s, on) - s.travel)));
    console.log(`    zone +-${(100 * (fixed + (perMetre * (from + to)) / 2)).toFixed(0)} cm holds the load in ${((100 * held.length) / part.length).toFixed(0)} % of ${part.length}, path in ${((100 * inPath.length) / part.length).toFixed(0)} %`);
  }
}
