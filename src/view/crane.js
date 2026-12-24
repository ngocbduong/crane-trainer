// The moving crane: bridge girders, trolley, ropes, hook block and sling.

import * as THREE from "three";
import { CRANE } from "../sim/config.js";
import { HALL } from "../sim/layout.js";
import { box, cylinder, material } from "./parts.js";

const YELLOW = 0xf2b705;
const UP = new THREE.Vector3(0, 1, 0);

/** A thin cylinder that can be stretched between two points. */
function createRope(radius) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 8), material(0x1f2426, 0.6, 0.4));
  mesh.castShadow = true;
  return mesh;
}

function stretch(rope, from, to) {
  const along = new THREE.Vector3().subVectors(to, from);
  rope.position.addVectors(from, to).multiplyScalar(0.5);
  rope.scale.y = along.length();
  rope.quaternion.setFromUnitVectors(UP, along.normalize());
}

export function createCrane() {
  const root = new THREE.Group();
  const bridge = new THREE.Group();
  const trolley = new THREE.Group();
  const hook = new THREE.Group();
  root.add(bridge, hook);
  bridge.add(trolley);

  const span = 2 * (HALL.halfWidth - 1);
  const top = CRANE.railHeight;
  for (const z of [-0.9, 0.9]) bridge.add(box(span, 0.75, 0.4, YELLOW, 0, top + 0.45, z));
  for (const side of [-1, 1]) bridge.add(box(0.45, 0.45, 3.4, 0x2a3135, (side * span) / 2, top + 0.2, 0));
  trolley.add(box(1.5, 0.3, 2.3, 0x2a3135, 0, top + 0.98, 0));
  const drum = cylinder(0.32, 1.5, 0x8c979c, 0, top + 1.4, 0);
  drum.rotation.x = Math.PI / 2;
  trolley.add(drum, box(0.6, 0.6, 0.6, 0xc8372d, 0.5, top + 1.4, 0.6));

  hook.add(box(0.42, 0.5, 0.26, YELLOW, 0, 0.5, 0), cylinder(0.05, 0.25, 0x2a3135, 0, 0.17, 0));
  const curve = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 24, Math.PI * 1.5), material(0x2a3135, 0.4, 0.6));
  curve.rotation.z = Math.PI * 0.75;
  hook.add(curve);

  const ropes = [-0.14, 0.14].map(() => createRope(0.018));
  const slings = [0, 1, 2, 3].map(() => createRope(0.022));
  root.add(...ropes, ...slings);

  function update(sim) {
    bridge.position.z = -sim.bridge.x;
    trolley.position.x = sim.trolley.x;
    const at = sim.hook;
    hook.position.set(at.t, at.y, -at.b);
    ropes.forEach((rope, i) => {
      const x = i ? 0.14 : -0.14;
      stretch(rope, new THREE.Vector3(sim.trolley.x + x, top + 1.2, -sim.bridge.x), new THREE.Vector3(at.t + x, at.y + 0.7, -at.b));
    });

    const load = sim.attached;
    slings.forEach((sling, i) => {
      sling.visible = Boolean(load);
      if (!load) return;
      const x = (i % 2 ? 1 : -1) * load.w * 0.35;
      const z = (i < 2 ? 1 : -1) * load.d * 0.35;
      stretch(sling, new THREE.Vector3(at.t, at.y - 0.1, -at.b), new THREE.Vector3(load.t + x, load.y + load.h * 0.95, -load.b + z));
    });
  }

  return { object: root, update };
}
