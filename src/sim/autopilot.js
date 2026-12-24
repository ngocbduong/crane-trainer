// A careful scripted operator. It drives the in-app demo and proves in the tests that the shift can be completed.

import { RIGGING } from "./config.js";
import { platformFor } from "./layout.js";
import { NO_INPUT } from "./simulation.js";

const CARRY_CLEARANCE = 3.1; // load bottom, above every obstacle

const press = (error, tolerance) => (Math.abs(error) > tolerance ? Math.sign(error) : 0);

export class Autopilot {
  constructor(sim) {
    this.sim = sim;
    this.phase = "approach";
    this.rest = null;
    this.ticks = 0;
  }

  next() {
    const { sim } = this;
    if (sim.finished) return NO_INPUT;
    if (this.ticks++ % 12 === 0) this.rest = sim.restPoint();
    return this[this.phase](sim.job);
  }

  driveTo([t, b]) {
    const { bridge, trolley } = this.sim;
    const near = Math.max(Math.abs(b - bridge.x), Math.abs(t - trolley.x)) < 1.2;
    const input = { bridge: press(b - this.rest.b, 0.06), trolley: press(t - this.rest.t, 0.06), hoist: 0, slow: near };
    const still = [bridge, trolley].every((a) => Math.abs(a.v) < 0.01 && Math.abs(a.th) < 0.004 && Math.abs(a.w) < 0.004);
    return { input, arrived: !input.bridge && !input.trolley && still };
  }

  standNear([t, b], side = -1) {
    const deck = platformFor([t, b]);
    if (deck) this.sim.placeOperator(deck.t, b);
    else this.sim.placeOperator(t, b + 3.2 * side);
  }

  approach(job) {
    this.standNear([job.t, job.b]);
    const { input, arrived } = this.driveTo([job.t, job.b]);
    if (arrived) this.phase = "hookOn";
    return input;
  }

  hookOn(job) {
    const gap = this.sim.hook.y - (job.y + job.h);
    if (gap < RIGGING.slingLength - 0.2) {
      if (this.sim.interact() === null) this.phase = "lift";
      return NO_INPUT;
    }
    return { ...NO_INPUT, hoist: -1 };
  }

  lift(job) {
    if (this.sim.lifted && job.y > CARRY_CLEARANCE) {
      // Wait beyond the target, so that the load never travels overhead
      this.standNear(job.to, Math.sign(job.to[1] - job.from[1]));
      this.phase = "carry";
    }
    return { ...NO_INPUT, hoist: 1, slow: job.y < 0.3 || !this.sim.lifted };
  }

  carry(job) {
    const { input, arrived } = this.driveTo(job.to);
    if (arrived) this.phase = "land";
    return input;
  }

  land(job) {
    const { sim } = this;
    if (sim.rigState === "slack" && sim.hook.y - (job.y + job.h) < RIGGING.slingLength - 0.2) {
      if (sim.interact() === null) this.phase = "clear";
      return NO_INPUT;
    }
    const height = job.y - sim.supportHeight(job, job, job.y + 0.12);
    return { ...NO_INPUT, hoist: -1, slow: height < 0.5 };
  }

  clear() {
    if (this.sim.hook.y > 4.6) this.phase = "approach";
    return { ...NO_INPUT, hoist: 1 };
  }
}
