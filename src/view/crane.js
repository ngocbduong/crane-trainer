// The moving crane: double-girder bridge, trolley, ropes, hook block and sling.

import * as THREE from "three";
import { CRANE } from "../sim/config.js";
import { bake, box, cylinder, material, roller } from "./parts.js";
import { RUNWAY } from "./hall.js";
import { sign } from "./textures.js";

const YELLOW = 0xf0b400;
const DARK = 0x272d31;
const UP = new THREE.Vector3(0, 1, 0);
const from = new THREE.Vector3();
const to = new THREE.Vector3();

/** A thin cylinder that can be stretched between two points. */
function createRope(radius) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6), material(0x1d2123, 0.6, 0.4));
  mesh.castShadow = true;
  return mesh;
}

function stretch(rope) {
  rope.position.addVectors(from, to).multiplyScalar(0.5);
  to.sub(from);
  rope.scale.y = to.length();
  rope.quaternion.setFromUnitVectors(UP, to.normalize());
}

function createBridge() {
  const parts = new THREE.Group();
  const span = 2 * RUNWAY.t;
  const y = RUNWAY.y + 0.1;
  for (const z of [-1, 1]) {
    parts.add(box(span, 1.1, 0.5, YELLOW, 0, y + 0.95, z), box(span, 0.08, 0.1, 0x8e989e, 0, y + 1.54, z));
    // Walkway rail along each girder
    for (const h of [1.6, 2.1]) parts.add(box(span - 1, 0.05, 0.05, DARK, 0, y + 0.45 + h, z * 1.65));
    for (let t = -span / 2 + 0.5; t < span / 2; t += 2) parts.add(box(0.05, 1.1, 0.05, DARK, t, y + 2, z * 1.65));
    parts.add(box(span - 1, 0.05, 0.5, 0x5a656c, 0, y + 1.48, z * 1.45));
  }
  for (const side of [-1, 1]) {
    parts.add(box(0.5, 0.6, 4.4, DARK, (side * span) / 2, y + 0.4, 0));
    for (const z of [-1.7, 1.7]) parts.add(roller("x", 0.25, 0.2, 0x8e989e, (side * span) / 2, y + 0.2, z));
    parts.add(box(0.5, 0.45, 0.8, 0x2f6db5, side * (span / 2 - 0.7), y + 0.5, 1.9));
  }
  parts.add(box(1.2, 1, 0.5, 0xb9c1c5, -span / 2 + 3, y + 2.05, 1.45)); // electrical cabinet
  return bake(parts);
}

function createTrolley() {
  const parts = new THREE.Group();
  const y = RUNWAY.y + 1.7;
  parts.add(box(2.2, 0.22, 2.6, DARK, 0, y + 0.1, 0), roller("x", 0.4, 1.4, 0x7f8a90, 0, y + 0.7, 0));
  parts.add(box(0.5, 0.75, 0.9, 0xb8341f, 0.98, y + 0.6, 0), roller("x", 0.3, 0.7, 0x2f6db5, -1.1, y + 0.6, 0.4));
  for (const x of [-0.9, 0.9]) for (const z of [-1, 1]) parts.add(roller("x", 0.18, 0.14, 0x8e989e, x, y, z));
  return bake(parts);
}

function createHook() {
  const parts = new THREE.Group();
  parts.add(box(0.5, 0.62, 0.3, YELLOW, 0, 0.72, 0), box(0.12, 0.5, 0.34, DARK, 0, 0.74, 0));
  for (const x of [-0.32, 0.32]) parts.add(roller("x", 0.3, 0.1, 0x6f7a80, x, 0.85, 0));
  parts.add(cylinder(0.07, 0.3, 0x9aa4a9, 0, 0.3, 0));
  const curve = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 10, 24, Math.PI * 1.45), material(DARK, 0.4, 0.6));
  curve.position.y = 0.05;
  curve.rotation.z = Math.PI * 0.8;
  curve.castShadow = true;
  parts.add(curve);
  return bake(parts);
}

export function createCrane() {
  const root = new THREE.Group();
  const bridge = createBridge();
  const trolley = createTrolley();
  const hook = createHook();
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshBasicMaterial({ map: sign("SWL 10 t", "#1c1e20", "#f0bc10") }));
    plate.position.set(-5, RUNWAY.y + 1.05, side * 1.26);
    if (side < 0) plate.rotation.y = Math.PI;
    bridge.add(plate);
  }
  bridge.add(trolley);
  root.add(bridge, hook);

  const falls = [[-0.32, -0.2], [-0.32, 0.2], [0.32, -0.2], [0.32, 0.2]].map(([x, z]) => ({ x, z, rope: createRope(0.016) }));
  const legs = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => ({ x, z, rope: createRope(0.024) }));
  root.add(...falls.map((f) => f.rope), ...legs.map((l) => l.rope));

  function update(sim) {
    bridge.position.z = -sim.bridge.x;
    trolley.position.x = sim.trolley.x;
    const at = sim.hook;
    hook.position.set(at.t, at.y, -at.b);
    for (const { x, z, rope } of falls) {
      from.set(sim.trolley.x + x, CRANE.railHeight + 1.6, -sim.bridge.x + z);
      to.set(at.t + x, at.y + 0.85, -at.b + z);
      stretch(rope);
    }

    // The sling lies on the next load until it is hooked on
    const load = sim.attached ?? sim.job;
    for (const { x, z, rope } of legs) {
      rope.visible = Boolean(load);
      if (!load) continue;
      const top = load.y + load.h;
      from.set(load.t + x * load.w * 0.38, top, -load.b + z * load.d * 0.36);
      if (sim.attached) to.set(at.t, at.y - 0.05, -at.b);
      else to.set(load.t, top + 0.12, -load.b);
      stretch(rope);
    }
  }

  return { object: root, update };
}
