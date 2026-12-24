// One mesh group per load. The origin is the centre of the bottom face.

import * as THREE from "three";
import { box, cylinder } from "./parts.js";

const BUILDERS = {
  housing({ w, d, h }) {
    const bore = cylinder(h * 0.32, d + 0.08, 0x2b3236, 0, h * 0.55, 0);
    bore.rotation.x = Math.PI / 2;
    return [box(w, h * 0.2, d, 0x587584, 0, h * 0.1, 0), box(w * 0.8, h * 0.8, d * 0.85, 0x6d8c9c, 0, h * 0.6, 0), bore];
  },
  coil({ d, h }) {
    const roll = cylinder(h / 2, d, 0xb4bcc0, 0, h / 2, 0);
    const eye = cylinder(h / 5, d + 0.03, 0x24292c, 0, h / 2, 0);
    roll.rotation.x = eye.rotation.x = Math.PI / 2;
    return [roll, eye];
  },
  base({ w, d, h }) {
    return [box(w, h * 0.55, d, 0x3f7d6d, 0, h * 0.275, 0), box(w * 0.3, h * 0.45, d, 0x4d9583, -w * 0.3, h * 0.775, 0), box(w * 0.3, h * 0.45, d, 0x4d9583, w * 0.3, h * 0.775, 0)];
  },
  bars({ w, d, h }) {
    const bars = [];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) {
        const bar = cylinder(h / 6, d, 0x9a8f85, (i - 1.5) * (w / 4), h / 6 + (row * h) / 3, 0);
        bar.rotation.x = Math.PI / 2;
        bars.push(bar);
      }
    }
    return bars;
  },
  die({ w, d, h }) {
    return [box(w, h * 0.4, d, 0x9c4a35, 0, h * 0.2, 0), box(w * 0.8, h * 0.2, d * 0.8, 0x33393d, 0, h * 0.5, 0), box(w, h * 0.4, d, 0xb0563e, 0, h * 0.8, 0)];
  },
  crate({ w, d, h }) {
    const parts = [box(w * 0.96, h, d * 0.96, 0xc89a5b, 0, h / 2, 0)];
    for (const y of [0.08, h - 0.08]) parts.push(box(w, 0.16, d, 0x9d7239, 0, y, 0));
    return parts;
  },
};

export function createLoad(load) {
  const group = new THREE.Group();
  group.add(...BUILDERS[load.kind](load));
  return group;
}
