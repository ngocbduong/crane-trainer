import assert from "node:assert/strict";
import { test } from "node:test";
import { createAxis, predictStop, stepAxis } from "../src/sim/axis.js";
import { DRIVES, G } from "../src/sim/config.js";

const RANGE = { min: -1000, max: 1000 };
const DT = 1 / 120;
const drive = DRIVES.workshop;

function run(axis, target, seconds, length, mode) {
  let peak = 0;
  for (let t = 0; t < seconds; t += DT) {
    stepAxis(axis, target, RANGE, length, 0, mode, DT);
    peak = Math.max(peak, Math.abs(axis.th));
  }
  return peak;
}

test("a free load swings with the period of a pendulum", () => {
  const axis = { ...createAxis(0), th: 0.02 };
  const crossings = [];
  let last = axis.th;
  for (let t = 0; t < 30; t += DT) {
    stepAxis(axis, 0, RANGE, 5, 0, { antiSway: false, braking: true, drive }, DT);
    if (last > 0 && axis.th <= 0) crossings.push(t);
    last = axis.th;
  }
  const period = (crossings.at(-1) - crossings[0]) / (crossings.length - 1);
  assert.ok(Math.abs(period - 2 * Math.PI * Math.sqrt(5 / G)) < 0.05, `period ${period}`);
});

for (const length of [2, 5, 9]) {
  test(`anti-sway leaves almost no swing after a stop, rope ${length} m`, () => {
    const residual = {};
    for (const antiSway of [true, false]) {
      const axis = createAxis(0);
      const mode = { antiSway, braking: false, drive };
      run(axis, 0.8, 13, length, mode);
      run(axis, 0, 10, length, mode);
      residual[antiSway] = run(axis, 0, 6, length, mode);
    }
    assert.ok(residual.true < 0.002, `with anti-sway ${residual.true}`);
    assert.ok(residual.false > residual.true, `without ${residual.false}`);
  });

  test(`the drive reaches the requested speed, rope ${length} m`, () => {
    const axis = createAxis(0);
    run(axis, 0.8, 25, length, { antiSway: true, braking: false, drive });
    assert.ok(Math.abs(axis.v - 0.8) < 0.01);
  });
}

for (const antiSway of [true, false]) {
  test(`the predicted stop matches the real stop, anti-sway ${antiSway}`, () => {
    const axis = createAxis(0);
    const mode = { antiSway, braking: false, drive };
    run(axis, 0.8, 4, 6, mode);
    const predicted = predictStop(axis, RANGE, 6, mode).x;
    run(axis, 0, 25, 6, mode);
    assert.ok(Math.abs(axis.x - predicted) < 0.05, `${axis.x} vs ${predicted}`);
  });
}

test("without anti-sway the load swings further after a stop", () => {
  const swing = [true, false].map((antiSway) => {
    const axis = createAxis(0);
    const mode = { antiSway, braking: false, drive };
    run(axis, 0.8, 2, 6, mode);
    const [low, high] = predictStop(axis, RANGE, 6, mode).end;
    return high - low;
  });
  assert.ok(swing[0] < 0.15, `with ${swing[0]}`);
  assert.ok(swing[1] > 2 * swing[0], `without ${swing[1]}`);
});

test("the drive stops at the end of its travel", () => {
  const axis = createAxis(0);
  for (let i = 0; i < 3000; i++) stepAxis(axis, 0.8, { min: -1, max: 2 }, 5, 0, { antiSway: true, braking: false, drive }, DT);
  assert.ok(axis.x <= 2 && axis.x > 1.9);
});

// Steady speed, then release: ramp v^2 / 2a, and with input shaping half the travel comes half a sway period later
for (const antiSway of [true, false]) {
  test(`the measured crane stops where the formula says, anti-sway ${antiSway}`, () => {
    const axis = createAxis(0);
    const exact = { ...DRIVES.measured, shaperLength: 1 };
    const mode = { antiSway, braking: false, drive: exact };
    run(axis, 0.54, 20, 3, mode);
    const start = axis.x;
    const predicted = predictStop(axis, RANGE, 3, mode).x;
    const swing = run(axis, 0, 12, 3, mode) && run(axis, 0, 6, 3, mode);
    const halfPeriod = Math.PI * Math.sqrt(3 / G);
    const formula = 0.54 ** 2 / (2 * exact.ramp) + (antiSway ? (0.54 * halfPeriod) / 2 : 0) + 0.54 * exact.lag;
    assert.ok(Math.abs(axis.x - start - formula) < 0.02, `${axis.x - start} vs ${formula}`);
    assert.ok(Math.abs(axis.x - predicted) < 0.02, `${axis.x} vs ${predicted}`);
    if (antiSway) assert.ok(swing < 0.002, `swing ${swing}`);
  });
}

test("a crane started again after an E-stop does not repeat old commands", () => {
  const axis = createAxis(0);
  const mode = { antiSway: true, braking: false, drive: DRIVES.measured };
  run(axis, 0.54, 5, 9, mode);
  run(axis, 0, 1, 9, { ...mode, braking: true });
  const start = axis.x;
  run(axis, 0, 5, 9, mode);
  assert.ok(Math.abs(axis.x - start) < 0.001);
});
