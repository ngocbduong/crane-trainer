import assert from "node:assert/strict";
import { test } from "node:test";
import { Autopilot } from "../src/sim/autopilot.js";
import { CRANE, DRIVES, STEP } from "../src/sim/config.js";
import { platformFor } from "../src/sim/layout.js";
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

for (const [name, drive] of Object.entries(DRIVES)) {
  test(`a careful operator completes the shift without incidents, ${name} crane`, () => {
    const sim = new Simulation(drive);
    driveUntil(sim, (s) => s.finished);
    assert.deepEqual(sim.incidents, []);
    assert.equal(sim.results.length, sim.loads.length);
    assert.equal(sim.score, 100);
    for (const load of sim.loads) assert.ok(Math.hypot(load.t - load.to[0], load.b - load.to[1]) < 0.4);
  });
}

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
  hold(sim, { bridge: 1 }, 5);
  assert.ok(sim.bridge.x > x + 0.3);
});

test("hooking on needs the operator, the hook and the height", () => {
  const sim = new Simulation();
  assert.match(sim.interact(), /Walk closer/);
  sim.placeOperator(sim.job.t, sim.job.b - 3);
  assert.match(sim.interact(), /Climb the platform/);
  sim.placeOperator(4, sim.job.b);
  assert.match(sim.interact(), /Centre the hook/);
  sim.trolley.x = sim.job.t;
  sim.bridge.x = sim.job.b;
  assert.match(sim.interact(), /Lower the hook/);
});

test("a suspended load cannot be unhooked", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "carry");
  sim.placeOperator(sim.job.t, sim.job.b - 3);
  sim.operator.y = 5;
  assert.match(sim.interact(), /slack/);
  assert.equal(sim.rigState, "lifted");
});

test("standing under a suspended load is one incident", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "carry");
  Object.assign(sim.operator, { t: sim.job.t, b: sim.job.b, y: 0 });
  hold(sim, {}, 8);
  assert.deepEqual(types(sim), ["under-load"]);
});

for (const [name, drive] of Object.entries(DRIVES)) for (const antiSway of [true, false]) {
  test(`the load passes only the predicted path and ends in the stop zone, ${name} crane, anti-sway ${antiSway}`, () => {
    for (const seconds of [0.5, 1.5, 3, 5]) {
      const sim = new Simulation(drive);
      driveUntil(sim, (s, p) => p.phase === "carry");
      sim.placeOperator(0, 1);
      sim.antiSway = antiSway;
      hold(sim, { bridge: 1, trolley: seconds < 2 ? -1 : 0 }, seconds);
      const { zone, path } = sim.restPoint();
      const inside = ({ t, b, w, d }, area) =>
        Math.abs(t - area.t) + w / 2 <= area.w / 2 && Math.abs(b - area.b) + d / 2 <= area.d / 2;
      for (let t = 0; t < 20; t += STEP) {
        sim.step();
        assert.ok(inside(sim.attached, path), `path, ${seconds} s, after ${t}`);
        if (t > 12) assert.ok(inside(sim.attached, zone), `zone, ${seconds} s, after ${t}`); // the crane is at rest by now
      }
      assert.deepEqual(sim.incidents, []);
    }
  });
}

test("landing at full hoist speed is a hard landing", () => {
  const sim = new Simulation();
  driveUntil(sim, (s, p) => p.phase === "land");
  hold(sim, { hoist: -1 }, 60);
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
  sim.loads[2].to = [-8.2, 31.5];
  driveUntil(sim, (s) => s.lifted && s.job.y > 0.8);
  sim.placeOperator(0, 1);
  sim.trolley.x = -8.2;
  hold(sim, { bridge: 1 }, 20);
  assert.deepEqual(types(sim), ["collision"]);
  assert.equal(sim.armed, false);
  const mill = { b: 24, d: 4 };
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
  sim.placeOperator(-8.2, 24);
  for (let i = 0; i < 600; i++) sim.moveOperator(1 / 60, 0, -1, 0);
  assert.ok(sim.operator.t < -10);
});

test("the operator cannot walk through the trailer", () => {
  const sim = new Simulation();
  sim.placeOperator(6.5, 1);
  for (let i = 0; i < 2000; i++) sim.moveOperator(1 / 60, 1, 0, 0);
  assert.ok(sim.operator.b < 2);
});

test("the stairs lead onto the platform and the rails hold the operator there", () => {
  const sim = new Simulation();
  sim.placeOperator(4, 15);
  for (let i = 0; i < 240; i++) sim.moveOperator(1 / 60, -1, 0, 0);
  assert.equal(sim.operator.y, 1);
  for (let i = 0; i < 240; i++) sim.moveOperator(1 / 60, 0, -1, 0);
  assert.equal(sim.operator.y, 1);
  assert.ok(sim.operator.t > 3.4);
  for (let i = 0; i < 600; i++) sim.moveOperator(1 / 60, 1, 0, 0);
  assert.equal(sim.operator.y, 0);
});

test("every load that is too high for the floor has a platform", () => {
  const sim = new Simulation();
  for (const load of sim.loads) load.y = 100; // only the hall itself counts
  for (const load of sim.loads) {
    for (const spot of [load.from, load.to]) {
      const top = sim.supportHeight({ t: spot[0], b: spot[1], w: load.w, d: load.d }, load, 10) + load.h;
      if (top > 2) assert.ok(platformFor(spot), load.name);
    }
  }
});
