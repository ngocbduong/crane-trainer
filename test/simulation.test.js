import assert from "node:assert/strict";
import { test } from "node:test";
import { Autopilot } from "../src/sim/autopilot.js";
import { CRANE, STEP } from "../src/sim/config.js";
import { NO_INPUT, Simulation } from "../src/sim/simulation.js";

const hold = (sim, input, seconds) => {
  for (let t = 0; t < seconds; t += STEP) sim.step({ ...NO_INPUT, ...input });
};

/** Runs the scripted operator until `done(sim)` holds. */
function driveUntil(sim, done, limit = 3600) {
  const pilot = new Autopilot(sim);
  while (!done(sim, pilot)) {
    assert.ok(sim.time < limit, `stuck in ${pilot.phase} on ${sim.job?.name}`);
    sim.step(pilot.next());
  }
  return pilot;
}

const types = (sim) => sim.incidents.map((i) => i.type);

test("a careful operator completes the shift without incidents", () => {
  const sim = new Simulation();
  driveUntil(sim, (s) => s.finished);
  assert.deepEqual(sim.incidents, []);
  assert.equal(sim.results.length, sim.loads.length);
  assert.equal(sim.score, 100);
  for (const load of sim.loads) assert.ok(Math.hypot(load.t - load.to[0], load.b - load.to[1]) < 0.4);
});

test("no load is above the rated capacity", () => {
  assert.ok(new Simulation().loads.every((l) => l.mass <= CRANE.ratedLoad));
});

test("E-stop blocks motion until the crane is armed again", () => {
  const sim = new Simulation();
  hold(sim, { bridge: 1 }, 3);
  sim.emergencyStop();
  hold(sim, { bridge: 1, hoist: 1 }, 2);
  const { x } = sim.bridge;
  hold(sim, { bridge: 1, hoist: 1 }, 2);
  assert.equal(sim.bridge.x, x);
  sim.arm();
  hold(sim, { bridge: 1 }, 3);
  assert.ok(sim.bridge.x > x + 0.5);
});

test("hooking on needs the operator, the hook and the height", () => {
  const sim = new Simulation();
  assert.match(sim.interact(), /Walk closer/);
  Object.assign(sim.operator, { t: sim.job.t, b: sim.job.b - 3 });
  assert.match(sim.interact(), /Centre the hook/);
  sim.trolley.x = sim.job.t;
  sim.bridge.x = sim.job.b;
  assert.match(sim.interact(), /Lower the hook/);
});

test("a suspended load cannot be unhooked", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "carry");
  Object.assign(sim.operator, { t: sim.job.t, b: sim.job.b - 3 });
  assert.match(sim.interact(), /slack/);
  assert.equal(sim.rigState, "lifted");
});

test("standing under a suspended load is one incident", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "carry");
  Object.assign(sim.operator, { t: sim.job.t, b: sim.job.b });
  hold(sim, {}, 8);
  assert.deepEqual(types(sim), ["under-load"]);
});

test("landing at full hoist speed is a hard landing", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "land");
  hold(sim, { hoist: -1 }, 40);
  assert.deepEqual(types(sim), ["hard-landing"]);
});

test("lifting with the hook off centre is a side pull", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "lift");
  sim.trolley.x += 0.8;
  hold(sim, { hoist: 1, slow: true }, 30);
  assert.ok(types(sim).includes("side-pull"));
});

test("hitting the milling machine trips the E-stop and stays outside it", () => {
  const sim = new Simulation();
  sim.jobIndex = 2;
  driveUntil(sim, (s) => s.lifted && s.job.y > 0.8);
  sim.operator.b = 1;
  hold(sim, { bridge: 1 }, 12);
  assert.deepEqual(types(sim), ["collision"]);
  assert.equal(sim.armed, false);
  const mill = { b: 26, d: 3.6 };
  assert.ok(sim.loads[2].b + sim.loads[2].d / 2 <= mill.b - mill.d / 2 + 0.01);
});

test("reset returns a hooked load to its start", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "carry");
  hold(sim, { bridge: 1 }, 5);
  sim.reset();
  assert.equal(sim.attached, null);
  assert.deepEqual([sim.job.t, sim.job.b], sim.job.from);
  assert.equal(sim.job.y, 1.1);
});

test("an operator touching an obstacle can still walk away", () => {
  const sim = new Simulation();
  Object.assign(sim.operator, { t: -5, b: 8 });
  for (let i = 0; i < 600; i++) sim.moveOperator(1 / 60, 0, 1, 0);
  assert.ok(sim.operator.t > 0);
});

test("the operator cannot walk through the truck", () => {
  const sim = new Simulation();
  Object.assign(sim.operator, { t: -5, b: 1 });
  for (let i = 0; i < 2000; i++) sim.moveOperator(1 / 60, 1, 0, 0);
  assert.ok(sim.operator.b < 4);
});
