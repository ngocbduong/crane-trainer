// One mesh group per load. The origin is the centre of the bottom face.

import * as THREE from "three";
import { bake, box, cylinder, roller } from "./parts.js";
import { sign } from "./textures.js";

const BUILDERS = {
  housing: ({ w, d, h }) => [
    box(w, h * 0.16, d, 0x66757f, 0, h * 0.08, 0),
    box(w * 0.82, h * 0.7, d * 0.7, 0x7d8d98, 0, h * 0.5, 0),
    box(w * 0.5, h * 0.15, d * 0.5, 0x66757f, 0, h * 0.92, 0),
    roller("z", h * 0.34, d, 0x8b9aa4, 0, h * 0.52, 0),
    roller("z", h * 0.2, d + 0.03, 0x2a3135, 0, h * 0.52, 0),
  ],
  hub: ({ w, d, h }) => [
    box(w, h * 0.2, d, 0x8a6a42, 0, h * 0.1, 0),
    cylinder(w * 0.46, h * 0.35, 0xa8b2b8, 0, h * 0.38, 0),
    cylinder(w * 0.32, h * 0.7, 0xbcc5ca, 0, h * 0.62, 0),
    cylinder(w * 0.15, h * 0.8, 0x353c40, 0, h * 0.61, 0),
  ],
  bed: ({ w, d, h }) => [
    box(w, h * 0.35, d, 0x4b6577, 0, h * 0.175, 0),
    box(w * 0.7, h * 0.4, d * 0.92, 0x587689, 0, h * 0.5, 0),
    ...[-1, 1].map((s) => box(w * 0.22, h * 0.3, d, 0x9caab3, s * w * 0.32, h * 0.85, 0)),
    ...[-0.3, 0, 0.3].map((z) => box(w * 0.94, h * 0.35, 0.08, 0x4b6577, 0, h * 0.5, z * d)),
  ],
  plate: ({ w, d, h }) => [box(w, h, d, 0xa9b4bb, 0, h / 2, 0), ...[-0.3, 0, 0.3].map((x) => box(0.05, 0.02, d * 0.96, 0x4a555c, x * w, h, 0))],
  bars({ w, d, h }) {
    const radius = h / 6;
    const parts = [];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) parts.push(roller("z", radius, d, row % 2 ? 0x8f979c : 0xa2aab0, (i - 1.5) * (w / 4), radius + row * 2 * radius, 0));
    }
    for (const z of [-0.35, 0.35]) parts.push(box(w + 0.04, h + 0.03, 0.06, 0x2a3135, 0, h / 2, z * d));
    return parts;
  },
  gearunit: ({ w, d, h }) => [
    box(w, h * 0.12, d, 0x2f4f66, 0, h * 0.06, 0),
    box(w * 0.8, h * 0.62, d * 0.8, 0x3f7196, 0, h * 0.43, 0),
    box(w * 0.7, h * 0.24, d * 0.55, 0x3f7196, 0, h * 0.86, 0),
    roller("x", 0.2, w, 0x9caab3, 0, h * 0.45, d * 0.2),
    roller("x", 0.32, w * 0.88, 0x2f4f66, 0, h * 0.45, -d * 0.18),
    box(w * 0.82, 0.05, d * 0.82, 0x2f4f66, 0, h * 0.45, 0),
  ],
  crate: ({ w, d, h }) => [
    box(w * 0.95, h * 0.92, d * 0.96, 0xc39a60, 0, h * 0.52, 0),
    ...[0.05, h - 0.06].map((y) => box(w, 0.1, d, 0x98713d, 0, y, 0)),
    ...[-1, 1].flatMap((x) => [-1, 0, 1].map((z) => box(0.05, h, 0.12, 0x98713d, x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.06)))),
  ],
};

/** Weight plate on both long sides. */
function massPlates({ mass, w, d, h }) {
  if (h < 0.5) return [];
  const paint = new THREE.MeshBasicMaterial({ map: sign(`${(mass / 1000).toFixed(1)} t`, "#f3f3ef", "#1c1e20") });
  return [-1, 1].map((side) => {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.7, d * 0.4), 0.22), paint);
    plate.position.set(side * (w / 2 + 0.012), h * 0.22, 0);
    plate.rotation.y = (side * Math.PI) / 2;
    return plate;
  });
}

export function createLoad(load) {
  const parts = new THREE.Group();
  parts.add(...BUILDERS[load.kind](load));
  const group = bake(parts);
  for (const plate of massPlates(load)) group.add(plate);
  return group;
}
