// Static surroundings: building, floor markings, obstacles and storage pads.

import * as THREE from "three";
import { HALL, OBSTACLES, PADS } from "../sim/layout.js";
import { box, material } from "./parts.js";

const WALL = 0x8fa3ad;
const STEEL = 0x34505f;

function building() {
  const group = new THREE.Group();
  const { halfWidth: w, length, height } = HALL;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * w, length), material(0x9aa19f, 0.85));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -length / 2;
  floor.receiveShadow = true;
  group.add(floor);

  for (const side of [-1, 1]) {
    group.add(box(0.2, 2.6, length, 0x5d7682, side * (w + 0.1), 1.3, -length / 2));
    group.add(box(0.2, height - 5.6, length, WALL, side * (w + 0.1), (height + 5.6) / 2, -length / 2));
    const windows = box(0.06, 3, length, 0xdcefff, side * (w + 0.1), 4.1, -length / 2);
    windows.material = new THREE.MeshBasicMaterial({ color: 0xd5e9f5 });
    group.add(windows);
    group.add(box(0.5, 0.6, length, STEEL, side * (w - 1), 8.7, -length / 2)); // runway beam
    group.add(box(0.12, 0.02, length, 0xf0c419, side * 1.1, 0.012, -length / 2)); // walkway line
    for (let b = 0; b <= length; b += 5.5) {
      group.add(box(0.45, height, 0.45, STEEL, side * (w - 0.5), height / 2, -b));
      group.add(box(0.08, 3, 0.12, WALL, side * w, 4.1, -b - 2.75));
    }
  }
  for (const b of [0, length]) group.add(box(2 * w, height, 0.2, WALL, 0, height / 2, -b));

  for (let b = 0; b <= length; b += 5.5) group.add(box(2 * w, 0.5, 0.25, STEEL, 0, height, -b));
  group.add(box(2 * w, 0.1, length, 0x4b5f69, 0, height + 0.4, -length / 2));
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  for (let b = 4; b < length; b += 6) {
    for (const t of [-6, 0, 6]) {
      const tube = box(1.8, 0.08, 0.35, 0xffffff, t, height - 0.35, -b);
      tube.material = lamp;
      group.add(tube);
    }
  }
  return group;
}

function truck({ w, d, h }) {
  const group = new THREE.Group();
  group.add(box(w, 0.2, d, 0x7a5a3a, 0, h - 0.1, 0));
  group.add(box(w * 0.6, 0.25, d, 0x23292d, 0, h - 0.33, 0));
  group.add(box(w, 1.5, 0.12, 0x2f6690, 0, h + 0.75, d / 2 + 0.06));
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 20);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) {
    for (const z of [-d / 2 + 0.8, -d / 2 + 1.9, d / 2 - 0.9]) {
      const mesh = new THREE.Mesh(wheel, material(0x1b1d1f, 0.9));
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(x, 0.42, z);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

function machine({ w, d, h }) {
  const group = new THREE.Group();
  group.add(box(w, 0.7, d, 0x2e6f62, 0, 0.35, 0));
  group.add(box(w * 0.45, h - 0.7, d * 0.4, 0xe6e8e3, -w * 0.2, (h + 0.7) / 2, -d * 0.2));
  group.add(box(w * 0.6, 0.35, d * 0.5, 0x9aa5aa, w * 0.1, 0.87, d * 0.15));
  group.add(box(0.5, 0.7, 0.1, 0x20272b, w * 0.4, 1.6, d * 0.3));
  return group;
}

function office({ w, d, h }) {
  const group = new THREE.Group();
  group.add(box(w, h, d, 0xd9d4c7, 0, h / 2, 0));
  group.add(box(w + 0.2, 0.15, d + 0.2, 0xb5482f, 0, h, 0));
  group.add(box(0.05, 1, d * 0.6, 0x31566b, -w / 2 - 0.02, 1.6, 0));
  return group;
}

function pad({ w, d, h }) {
  const group = new THREE.Group();
  for (const z of [-0.35, 0.35]) group.add(box(w, h, 0.25, 0xa8773f, 0, h / 2, z * d));
  return group;
}

const BUILDERS = { truck, machine, office, pad };

export function createHall() {
  const group = building();
  for (const item of [...OBSTACLES, ...PADS]) {
    const mesh = BUILDERS[item.kind](item);
    mesh.position.set(item.t, 0, -item.b);
    group.add(mesh);
  }
  return group;
}
