// Models for everything standing on the hall floor. Each builder returns parts around the item's centre.

import * as THREE from "three";
import { box, cylinder, roller } from "./parts.js";

const STEEL = 0x59646c;
const DARK = 0x24292d;
const WOOD = 0xa67c48;
const LIGHT = 0xd3d8da;
const YELLOW = 0xeab308;
const BOX_COLORS = [0xb4532f, 0x47759b, 0xb58b4c, 0x8a9399, 0x3f7f78, 0x9c3f35];

let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const legs = (w, d, h, color) =>
  [-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.1, h, 0.1, color, x * (w / 2 - 0.08), h / 2, z * (d / 2 - 0.08))));

export const BUILDERS = {
  trailer({ w, d, h }) {
    const parts = [box(w, 0.14, d, 0x80603b, 0, h - 0.07, 0), box(w + 0.04, 0.2, d + 0.04, 0x35597f, 0, h - 0.24, 0)];
    for (const x of [-0.45, 0.45]) parts.push(box(0.16, 0.35, d - 0.4, DARK, x, h - 0.5, 0));
    for (const z of [2.2, 3.4, 4.6]) {
      for (const x of [-1, 1]) {
        parts.push(roller("x", 0.46, 0.34, 0x17191b, x * (w / 2 - 0.22), 0.46, z), roller("x", 0.2, 0.36, 0x9aa3a8, x * (w / 2 - 0.22), 0.46, z));
      }
    }
    for (const x of [-0.8, 0.8]) parts.push(box(0.14, h - 0.35, 0.14, STEEL, x, (h - 0.35) / 2, -d / 2 + 1.6));
    parts.push(box(w, 0.9, 0.1, 0x35597f, 0, h + 0.45, -d / 2 + 0.05));
    return parts;
  },
  pad: ({ w, d, h }) => [-0.36, 0, 0.36].map((z) => box(w, h, 0.22, WOOD, 0, h / 2, z * d)),
  table: ({ w, d, h }) => [box(w, 0.12, d, 0x7d8890, 0, h - 0.06, 0), ...legs(w, d, h - 0.1, 0x3b6a8f), box(w - 0.2, 0.05, d - 0.2, STEEL, 0, 0.25, 0)],
  stand: ({ w, d, h }) => [box(w, 0.14, d, 0x68737b, 0, h - 0.07, 0), ...legs(w, d, h, 0x46525a), box(w - 0.1, 0.08, 0.08, YELLOW, 0, h * 0.4, d / 2 - 0.1), box(w - 0.1, 0.08, 0.08, YELLOW, 0, h * 0.4, -d / 2 + 0.1)],
  cnc({ w, d, h }) {
    const face = w / 2;
    return [
      box(w, h - 0.25, d, LIGHT, 0, (h - 0.25) / 2 + 0.05, 0),
      box(w + 0.06, 0.25, d + 0.06, 0xc65327, 0, h - 0.12, 0),
      box(w + 0.06, 0.3, d + 0.06, DARK, 0, 0.15, 0),
      box(0.05, 1.2, d * 0.5, 0x1f3b4a, face + 0.02, 1.5, 0.2),
      box(0.08, 1.4, 0.06, STEEL, face + 0.03, 1.5, 0.2),
      box(0.35, 0.7, 0.5, DARK, face + 0.18, 1.45, -d / 2 + 0.45),
      box(0.02, 0.35, 0.38, 0x58c6e8, face + 0.37, 1.55, -d / 2 + 0.45),
      cylinder(0.05, 0.35, 0x37c871, face - 0.3, h + 0.17, -d / 2 + 0.3),
    ];
  },
  saw({ w, d, h }) {
    return [box(w, 0.7, d, 0x4d7d57, 0, 0.35, 0), box(w * 0.8, h - 0.7, 1, 0xd8dcda, 0, (h + 0.7) / 2, 0), roller("z", 0.32, 0.12, STEEL, -w / 2 - 0.05, 1, 0), box(w * 0.7, 0.1, d - 0.2, STEEL, 0, 0.75, 0)];
  },
  rollers({ w, d, h }) {
    const parts = [box(0.08, 0.16, d, 0x2f5e9e, -w / 2 + 0.04, h - 0.1, 0), box(0.08, 0.16, d, 0x2f5e9e, w / 2 - 0.04, h - 0.1, 0), ...legs(w, d, h - 0.1, 0x2f5e9e)];
    for (let z = -d / 2 + 0.25; z < d / 2; z += 0.42) parts.push(roller("x", 0.06, w - 0.16, 0xaab3b8, 0, h - 0.06, z));
    return parts;
  },
  deck: ({ w, d, h }) => [box(w, 0.08, d, 0x6b767d, 0, h - 0.04, 0), ...legs(w, d, h - 0.05, YELLOW)],
  tread: ({ w, d, h }) => [box(w, 0.06, d, 0x6b767d, 0, h - 0.03, 0), box(w, 0.06, 0.04, YELLOW, 0, h - 0.03, d / 2), box(w - 0.1, h, 0.04, 0x46525a, 0, h / 2, 0)],
  rail({ w, d, h, floor }) {
    const long = Math.max(w, d);
    const parts = [floor + 0.55, h - 0.03].map((y) => box(Math.max(w, 0.05), 0.05, Math.max(d, 0.05), YELLOW, 0, y, 0));
    const posts = Math.max(1, Math.round(long / 1.2));
    for (let i = 0; i <= posts; i++) {
      const at = (i / posts - 0.5) * (long - 0.05);
      parts.push(box(0.05, h - floor, 0.05, YELLOW, w > d ? at : 0, (h + floor) / 2, w > d ? 0 : at));
    }
    return parts;
  },
  fence: (item) => BUILDERS.rail({ ...item, floor: 0 }),
  forklift({ w, d, h }) {
    const parts = [box(w * 0.9, 0.7, d * 0.55, 0xe0921a, 0, 0.6, 0.25), box(w * 0.9, 0.5, 0.45, DARK, 0, 0.75, d / 2 - 0.4), box(w * 0.9, 0.07, 1.1, DARK, 0, h, 0.15), box(0.5, 0.5, 0.45, DARK, 0, 1.15, 0.35)];
    for (const x of [-1, 1]) {
      parts.push(box(0.06, 1.2, 0.06, DARK, x * 0.5, 1.5, -0.35), box(0.06, 1.2, 0.06, DARK, x * 0.5, 1.5, 0.65), box(0.1, h, 0.12, STEEL, x * 0.32, h / 2, -d / 2 + 0.75));
      parts.push(box(0.12, 0.05, 0.75, STEEL, x * 0.28, 0.12, -d / 2 + 0.37));
      for (const z of [-0.45, 0.85]) parts.push(roller("x", 0.28, 0.22, 0x17191b, x * (w / 2 - 0.12), 0.28, z));
    }
    return parts;
  },
  bench: ({ w, d, h }) => [box(w, 0.08, d, 0xb98650, 0, h - 0.04, 0), ...legs(w, d, h, 0x3f4a52), box(w - 0.15, 0.4, 0.7, 0x345f86, 0, h - 0.3, d / 2 - 0.5), box(0.25, 0.22, 0.3, 0x4d7d57, 0, h + 0.11, -d / 2 + 0.5)],
  cabinet: ({ w, d, h }) => [box(w, h, d, 0x8d2f2a, 0, h / 2, 0), box(w + 0.02, h - 0.15, 0.02, DARK, 0, h / 2, 0), box(w + 0.03, 0.18, 0.04, LIGHT, 0, h * 0.55, 0.1)],
  cart: ({ w, d, h }) => [0.25, 0.55, h - 0.05].map((y) => box(w, 0.06, d, 0xd0582a, 0, y, 0)).concat(legs(w, d, h, DARK)),
  bin: ({ w, d, h }) => [box(w, 0.06, d, 0x456f8c, 0, 0.12, 0), box(w, h, 0.05, 0x456f8c, 0, h / 2, d / 2), box(w, h, 0.05, 0x456f8c, 0, h / 2, -d / 2), box(0.05, h, d, 0x456f8c, w / 2, h / 2, 0), box(0.05, h, d, 0x456f8c, -w / 2, h / 2, 0), box(w - 0.1, 0.3, d - 0.1, 0x8b8f92, 0, h - 0.35, 0)],
  palletstack({ w, d, h }) {
    const parts = [];
    for (let y = 0.07; y < h; y += 0.15) for (const z of [-0.4, 0, 0.4]) parts.push(box(w, 0.1, 0.2, WOOD, 0, y, z * d));
    return parts;
  },
  column: ({ h }) => [box(0.8, h, 0.1, 0x46535c, 0, h / 2, -0.32), box(0.8, h, 0.1, 0x46535c, 0, h / 2, 0.32), box(0.12, h, 0.6, 0x3c4850, 0, h / 2, 0), box(0.84, 1.2, 0.84, YELLOW, 0, 0.6, 0)],
  rack({ w, d, h }) {
    const parts = [];
    for (const z of [-d / 2, 0, d / 2]) for (const x of [-1, 1]) parts.push(box(0.1, h, 0.1, 0x2b5597, x * (w / 2 - 0.05), h / 2, z));
    for (let level = 0; level < 4; level++) {
      const y = 0.15 + level * 1.45;
      if (level) for (const x of [-1, 1]) parts.push(box(0.06, 0.14, d, 0xd8692a, x * (w / 2 - 0.05), y - 0.07, 0));
      for (let slot = 0; slot < 4; slot++) {
        if (random() < 0.18) continue;
        const bh = 0.5 + random() * 0.55;
        const color = BOX_COLORS[Math.floor(random() * BOX_COLORS.length)];
        const z = (slot - 1.5) * (d / 4);
        parts.push(box(w * 0.85, 0.1, d / 4 - 0.12, WOOD, 0, y + 0.05, z), box(w * 0.78, bh, d / 4 - 0.22, color, 0, y + 0.1 + bh / 2, z));
      }
    }
    return parts;
  },
  office({ w, d, h }) {
    const glass = new THREE.MeshStandardMaterial({ color: 0x9cc4d6, roughness: 0.15, metalness: 0.3 });
    return [box(w, h, d, 0xcfcabb, 0, h / 2, 0), box(w + 0.2, 0.16, d + 0.2, 0xb5522d, 0, h, 0), box(w * 0.55, 1.1, 0.05, glass, -0.8, 1.7, d / 2 + 0.02), box(0.9, 2.05, 0.05, 0x3b5566, w / 2 - 0.8, 1.03, d / 2 + 0.02)];
  },
};
