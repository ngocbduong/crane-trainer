// The whole shift: crane, rigging, loads, operator and incidents. No rendering or browser code here.

import { createAxis, predictStop, stepAxis } from "./axis.js";
import { predictBlendedStop } from "./blend.js";
import { CRANE, DRIVES, G, LIMITS, OPERATOR, RIGGING, STEP } from "./config.js";
import { HALL, JOBS, OBSTACLES, PADS, SURROUNDINGS, overlaps } from "./layout.js";

const INCIDENT_COOLDOWN = 4; // s before the same incident counts again
const PENALTY = 10;
const HOOK_SIZE = { w: 0.5, d: 0.5 }; // m, for the stop zone of the empty hook

const NAMES = { cnc: "machine", stand: "stand", deck: "platform", tread: "platform", rail: "platform", palletstack: "pallets", rollers: "saw rollers" };

export const NO_INPUT = { bridge: 0, trolley: 0, hoist: 0, slow: false };

export class Simulation {
  constructor(drive = DRIVES.workshop) {
    this.drive = drive;
    this.time = 0;
    this.incidents = [];
    this.lastIncident = {};
    this.jobIndex = 0;
    this.results = [];
    this.jobStart = 0;
    this.antiSway = true;
    this.operator = { t: 0, b: 7, y: 0 };
    this.loads = JOBS.map((job) => ({ ...job, t: job.from[0], b: job.from[1], y: 0, tension: 0 }));
    for (const load of this.loads) load.y = this.supportHeight(load, load);
    this.homeCrane();
  }

  homeCrane() {
    this.bridge = createAxis(CRANE.home.bridge, "bridge");
    this.trolley = createAxis(CRANE.home.trolley, "trolley");
    this.rope = { length: CRANE.home.rope, v: 0, a: 0 };
    this.armed = true;
    this.attached = null;
    this.lifted = false;
  }

  /** Brings the crane home. A load still on the hook goes back to where its job started. */
  reset() {
    const load = this.attached;
    this.homeCrane();
    if (load) {
      [load.t, load.b] = load.from;
      load.tension = 0;
      load.y = this.supportHeight(load, load);
    }
  }

  get job() {
    return this.loads[this.jobIndex] ?? null;
  }

  get finished() {
    return this.jobIndex >= this.loads.length;
  }

  get score() {
    return Math.max(0, 100 - PENALTY * this.incidents.length);
  }

  get mode() {
    return { antiSway: this.antiSway, braking: !this.armed, drive: this.drive };
  }

  /** Suspension point to centre of mass. */
  get pendulumLength() {
    return this.rope.length + (this.lifted ? RIGGING.slingLength + this.attached.h / 2 : 0.3);
  }

  /** A point hanging `length` below the trolley, following the sway. */
  hanging(length) {
    const { bridge, trolley } = this;
    return {
      t: trolley.x + length * Math.sin(trolley.th),
      b: bridge.x + length * Math.sin(bridge.th),
      y: CRANE.railHeight - length * Math.cos(trolley.th) * Math.cos(bridge.th),
    };
  }

  get hook() {
    return this.hanging(this.rope.length);
  }

  /** free | slack | taut | lifted */
  get rigState() {
    if (!this.attached) return "free";
    if (this.lifted) return "lifted";
    return this.attached.tension > 0 ? "taut" : "slack";
  }

  /** Highest surface under a footprint. `below` ignores anything reaching above that height. */
  supportHeight(box, self, below = Infinity) {
    let top = 0;
    for (const item of [...OBSTACLES, ...PADS]) {
      if (item.h <= below && overlaps(box, item)) top = Math.max(top, item.h);
    }
    for (const other of this.loads) {
      const otherTop = other.y + other.h;
      if (other !== self && otherTop <= below && overlaps(box, other)) top = Math.max(top, otherTop);
    }
    return top;
  }

  /**
   * Where the crane stops if every button is released now, the floor area (`zone`) the load then
   * stays within, and the area (`path`) it passes until then. Both include its size and a margin.
   */
  restPoint() {
    const length = this.pendulumLength;
    // An E-stop brakes the same way on every crane, so it is always simulated
    const blended = this.drive.blend && this.armed;
    const predict = blended ? predictBlendedStop : predictStop;
    const margin = blended ? 0 : CRANE.stopMargin; // the blend has learned its width
    const t = predict(this.trolley, CRANE.trolley, length, this.mode);
    const b = predict(this.bridge, CRANE.bridge, length, this.mode);
    const { w, d } = this.lifted ? this.attached : HOOK_SIZE;
    const area = ([t0, t1], [b0, b1]) => ({
      t: (t0 + t1) / 2,
      b: (b0 + b1) / 2,
      w: t1 - t0 + w + 2 * margin,
      d: b1 - b0 + d + 2 * margin,
    });
    return { t: t.x, b: b.x, zone: area(t.end, b.end), path: area(t.path, b.path) };
  }

  incident(type, message) {
    if (this.time - (this.lastIncident[type] ?? -Infinity) > INCIDENT_COOLDOWN) {
      this.incidents.push({ type, message, time: this.time, job: this.job?.name ?? "" });
    }
    this.lastIncident[type] = this.time; // ongoing contact stays one incident
  }

  emergencyStop() {
    this.armed = false;
  }

  arm() {
    this.armed = true;
  }

  operatorDistance(point) {
    return Math.hypot(this.operator.t - point.t, this.operator.b - point.b);
  }

  /** Why the sling cannot be hooked on or off right now, or null if it can. */
  interactionBlock() {
    if (this.finished) return "Shift complete";
    const load = this.attached ?? this.job;
    if (this.operatorDistance(load) > RIGGING.operatorReach) return "Walk closer to the load";
    if (load.y + load.h > this.operator.y + RIGGING.reachHeight) return "Climb the platform to reach the sling";
    if (this.attached) return this.rigState === "slack" ? null : "Lower the hook until the sling is slack";
    const hook = this.hook;
    if (Math.hypot(hook.t - load.t, hook.b - load.b) > RIGGING.hookReach) return "Centre the hook over the load";
    if (hook.y - (load.y + load.h) > RIGGING.slingLength) return "Lower the hook";
    return null;
  }

  interact() {
    const blocked = this.interactionBlock();
    if (blocked) return blocked;
    if (!this.attached) {
      this.attached = this.job;
      return null;
    }
    const load = this.attached;
    this.attached = null;
    if (Math.hypot(load.t - load.to[0], load.b - load.to[1]) <= LIMITS.placement) this.completeJob(load);
    return null;
  }

  completeJob(load) {
    this.results.push({
      name: load.name,
      seconds: this.time - this.jobStart,
      offset: Math.hypot(load.t - load.to[0], load.b - load.to[1]),
      incidents: this.incidents.filter((i) => i.job === load.name).length,
    });
    this.jobStart = this.time;
    this.jobIndex += 1;
  }

  /** Height of the platform or stair under a point, if it is not above `reach`. */
  groundHeight({ t, b }, reach) {
    const point = { t, b, w: 0, d: 0 };
    return OBSTACLES.reduce((top, o) => (o.walkable && o.h <= reach && overlaps(point, o) ? Math.max(top, o.h) : top), 0);
  }

  placeOperator(t, b) {
    this.operator = { t, b, y: this.groundHeight({ t, b }, Infinity) };
  }

  moveOperator(dt, forward, right, yaw) {
    const size = Math.hypot(forward, right);
    if (!size) return;
    const distance = (OPERATOR.speed * dt) / Math.max(1, size);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const move = (axis, delta) => {
      const here = { ...this.operator, w: OPERATOR.size, d: OPERATOR.size };
      const next = { ...here, [axis]: here[axis] + delta };
      const feet = here.y + OPERATOR.stepUp;
      // Something already touching the operator does not block, so nobody can get trapped
      const blocks = (item, base, top) => top > feet && base < here.y + OPERATOR.height && overlaps(next, item) && !overlaps(here, item);
      const blocked = [...OBSTACLES, ...SURROUNDINGS].some((o) => blocks(o, 0, o.h)) || this.loads.some((l) => blocks(l, l.y, l.y + l.h));
      if (blocked || Math.abs(next.t) > HALL.halfWidth - 0.5 || next.b < 0.5 || next.b > HALL.length - 0.5) return;
      this.operator[axis] = next[axis];
      this.operator.y = this.groundHeight(this.operator, feet);
    };
    move("t", (-sin * forward + cos * right) * distance);
    move("b", (cos * forward + sin * right) * distance);
  }

  step(input = NO_INPUT, dt = STEP) {
    if (this.finished) input = NO_INPUT;
    this.time += dt;
    this.stepHoist(input, dt);

    const length = this.pendulumLength;
    const speed = (axis, range, fast, direction) => {
      const room = direction > 0 ? range.max - axis.x : axis.x - range.min;
      return direction * (input.slow || room < CRANE.slowZone ? range.slow : fast);
    };
    const before = this.lifted ? { t: this.attached.t, b: this.attached.b } : null;
    stepAxis(this.bridge, speed(this.bridge, CRANE.bridge, this.drive.bridge, input.bridge), CRANE.bridge, length, this.rope.v, this.mode, dt);
    stepAxis(this.trolley, speed(this.trolley, CRANE.trolley, this.drive.trolley, input.trolley), CRANE.trolley, length, this.rope.v, this.mode, dt);

    if (this.lifted) this.carryLoad(before, dt);
    else if (this.attached) this.tensionSling();
  }

  stepHoist(input, dt) {
    const { hoist } = CRANE;
    // input.hoist > 0 raises the hook, which shortens the rope
    const target = this.armed ? -input.hoist * (input.slow ? hoist.slow : hoist.fast) : 0;
    const change = (this.armed ? hoist.accel : CRANE.brakeDecel) * dt;
    const dv = Math.max(-change, Math.min(change, target - this.rope.v));
    this.rope.v += dv;
    this.rope.a = dv / dt;

    const next = this.rope.length + this.rope.v * dt;
    const hook = this.hook;
    const clearance = hook.y - this.supportHeight({ t: hook.t, b: hook.b, w: 0.3, d: 0.3 }, null);
    const grounded = !this.lifted && this.rope.v > 0 && clearance < 0.3;
    if (next < hoist.min || next > hoist.max || grounded) this.rope.v = 0;
    else this.rope.length = next;
  }

  tensionSling() {
    const load = this.attached;
    const hook = this.hook;
    const side = Math.hypot(hook.t - load.t, hook.b - load.b);
    const reach = Math.hypot(side, hook.y - (load.y + load.h));
    const stretch = Math.max(0, reach - RIGGING.slingLength) / RIGGING.slingStretch;
    load.tension = Math.min(1, stretch) * load.mass;
    if (stretch > 0 && side > LIMITS.sidePull) this.incident("side-pull", "Side pull: hook was not above the load");
    if (stretch < 1) return;

    // The load hangs where it stood, so an off-centre lift starts to swing
    this.lifted = true;
    const length = this.rope.length + RIGGING.slingLength;
    for (const [axis, at] of [[this.trolley, load.t], [this.bridge, load.b]]) {
      axis.th = Math.asin(Math.max(-0.5, Math.min(0.5, (at - axis.x) / length)));
      axis.w = 0;
    }
  }

  carryLoad(before, dt) {
    const load = this.attached;
    const length = this.rope.length + RIGGING.slingLength;
    load.tension = load.mass * (1 - this.rope.a / G);

    const lug = this.hanging(length);
    const moved = { ...load, t: lug.t, b: lug.b, y: lug.y - load.h };
    const hit = this.findCollision(moved, load);
    if (hit) {
      this.bounce(before, length);
      this.incident("collision", `Load struck ${hit}`);
      this.emergencyStop();
      moved.t = before.t;
      moved.b = before.b;
    }

    const support = this.supportHeight(moved, load, moved.y + 0.12);
    if (moved.y <= support) {
      if (this.rope.v > 0) this.land(moved, before, dt);
      moved.y = support;
    }
    Object.assign(load, { t: moved.t, b: moved.b, y: moved.y });
    this.checkDangerZone(load);
  }

  findCollision(box, self) {
    const top = box.y + box.h;
    const solid = (item, base, height) => base < top && base + height > box.y + 0.12 && overlaps(box, item);
    const obstacle = OBSTACLES.find((o) => solid(o, 0, o.h));
    if (obstacle) return `the ${NAMES[obstacle.kind] ?? obstacle.kind}`;
    return this.loads.find((l) => l !== self && solid(l, l.y, l.h))?.name.toLowerCase();
  }

  /** Keeps the load where it touched and turns its swing around. */
  bounce(at, length) {
    for (const [axis, x] of [[this.trolley, at.t], [this.bridge, at.b]]) {
      axis.th = Math.asin(Math.max(-0.5, Math.min(0.5, (x - axis.x) / length)));
      axis.w *= -0.3;
    }
  }

  land(at, before, dt) {
    if (this.rope.v > LIMITS.landingSpeed) this.incident("hard-landing", "Hard landing: use slow step near the floor");
    const drift = Math.hypot(at.t - before.t, at.b - before.b) / dt;
    if (drift > LIMITS.landingDrift) this.incident("drift", "Load was still moving sideways when it landed");
    this.lifted = false;
    this.attached.tension = 0;
    for (const axis of [this.trolley, this.bridge]) {
      axis.th = 0;
      axis.w = 0;
    }
  }

  checkDangerZone(load) {
    const person = { ...this.operator, w: OPERATOR.size, d: OPERATOR.size };
    const head = person.y + OPERATOR.height;
    if (load.y < head && load.y + load.h > person.y && overlaps(person, load)) {
      this.incident("struck", "Operator struck by the load");
    } else if (load.y > person.y + 0.3 && overlaps(person, load, LIMITS.dangerMargin)) {
      this.incident("under-load", "Operator under a suspended load");
    }
  }
}
