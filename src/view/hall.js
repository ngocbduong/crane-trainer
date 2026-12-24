// Building shell, floor markings and all fixed equipment.

import * as THREE from "three";
import { CRANE } from "../sim/config.js";
import { HALL, OBSTACLES, PADS, SURROUNDINGS } from "../sim/layout.js";
import { BUILDERS } from "./equipment.js";
import { bake, box } from "./parts.js";
import { concrete, directionBoard, hazard, sheeting, sign } from "./textures.js";

const { halfWidth: W, length: L, height: H } = HALL;
const BAY = 5.5;
export const RUNWAY = { t: 11.4, y: 15.4 };

function textured(texture, repeatX, repeatY) {
  const map = texture.clone();
  map.repeat.set(repeatX, repeatY);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
}

function shell() {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, L), textured(concrete(), (2 * W) / 6, L / 6));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -L / 2;
  group.add(floor);

  const sheet = sheeting();
  const long = textured(sheet, L, 1);
  const short = textured(sheet, 2 * W, 1);
  const glass = new THREE.MeshBasicMaterial({ color: 0xcfe6f4 });
  const steel = 0x4c5860;
  const wall = (w, h, d, surface, x, y, z) => {
    const mesh = box(w, h, d, surface, x, y, z);
    mesh.castShadow = false;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    const x = side * (W + 0.1);
    wall(0.2, 1.2, L, 0x6d777c, x, 0.6, -L / 2);
    wall(0.2, 12.8, L, long, x, 7.6, -L / 2);
    wall(0.08, 3, L, glass, x, 15.5, -L / 2); // ribbon window
    wall(0.2, H - 17, L, long, x, (H + 17) / 2, -L / 2);
    group.add(box(0.45, 0.8, L, steel, side * RUNWAY.t, RUNWAY.y - 0.4, -L / 2), box(0.1, 0.1, L, 0x8e989e, side * RUNWAY.t, RUNWAY.y + 0.05, -L / 2));
  }
  for (const b of [0, L]) wall(2 * W, H, 0.2, short, 0, H / 2, -b);

  const daylight = new THREE.MeshBasicMaterial({ color: 0xe6f2fa });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff3d2 });
  wall(2 * W, 0.15, L, 0x3a4349, 0, H + 0.5, -L / 2);
  for (let b = 2.5; b < L; b += BAY) {
    group.add(box(2 * W, 0.18, 0.25, steel, 0, H + 0.25, -b), box(2 * W, 0.18, 0.25, steel, 0, H - 0.9, -b));
    for (let t = -W + 1; t < W; t += 2) {
      const brace = box(0.1, 1.45, 0.1, steel, t, H - 0.33, -b);
      brace.rotation.z = (Math.round(t) % 4 === 0 ? 1 : -1) * 0.72;
      group.add(brace);
    }
    for (const t of [-7, 7]) wall(3, 0.05, 2.6, daylight, t, H + 0.4, -b - BAY / 2);
    for (const t of [-3.2, 3.2]) wall(0.4, 0.1, 1.6, lamp, t, H - 1.1, -b - BAY / 2);
  }
  return group;
}

function markings() {
  const group = new THREE.Group();
  const flat = (w, d, surface, t, b, y = 0.012) => {
    const mesh = box(w, 0.012, d, surface, t, y, -b);
    mesh.castShadow = false;
    group.add(mesh);
  };
  const YELLOW = 0xe2b416;
  for (const t of [-1.6, 1.6]) flat(0.1, L - 8, YELLOW, t, L / 2);
  flat(3.1, L - 8, 0x5f7f6c, 0, L / 2, 0.006);
  const stripes = textured(hazard(), 1, 1);
  for (const pad of PADS) {
    const [w, d] = [pad.w + 0.5, pad.d + 0.5];
    for (const s of [-1, 1]) {
      flat(w, 0.08, YELLOW, pad.t, pad.b + (s * d) / 2);
      flat(0.08, d, YELLOW, pad.t + (s * w) / 2, pad.b);
    }
  }
  for (const b of [4.2, L - 5]) flat(3.1, 0.35, stripes, 0, b, 0.02);
  return group;
}

function boards() {
  const group = new THREE.Group();
  const add = (texture, w, h, x, y, z, turn) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    group.add(mesh);
  };
  add(directionBoard("forward"), 3.4, 3.4, 0, 8.5, -L + 0.15, 0);
  add(directionBoard("back"), 3.4, 3.4, 0, 8.5, -0.15, Math.PI);
  for (const b of [12, 30, 48]) {
    add(directionBoard("left"), 2.6, 2.6, -W + 0.05, 8.5, -b, Math.PI / 2);
    add(directionBoard("right"), 2.6, 2.6, W - 0.05, 8.5, -b, -Math.PI / 2);
  }
  const zones = [["RECEIVING", 8, "#23577f"], ["RAW STORAGE", 18, "#2d6a48"], ["MACHINING", 28, "#a3541f"], ["ASSEMBLY", 39, "#6a4a86"], ["SHIPPING", 48, "#8b2f2a"]];
  for (const [text, b, color] of zones) {
    const texture = sign(text, color);
    add(texture, 3.6, 1.12, -11.4, 6.4, -b, Math.PI / 2);
    add(texture, 3.6, 1.12, 11.4, 6.4, -b, -Math.PI / 2);
  }
  add(sign(`SWL ${CRANE.ratedLoad / 1000} t`, "#f0bc10", "#1c1e20"), 3, 0.94, 0, 5.6, -L + 0.16, 0);
  return group;
}

export function createHall() {
  const fixed = shell();
  fixed.add(markings());
  for (const item of [...OBSTACLES, ...PADS, ...SURROUNDINGS]) {
    const group = new THREE.Group();
    group.add(...BUILDERS[item.kind](item));
    group.position.set(item.t, 0, -item.b);
    // Machines and racks on the right-hand side face the aisle as well
    if (item.t > 0 && ["saw", "rack", "cabinet"].includes(item.kind)) group.rotation.y = Math.PI;
    fixed.add(group);
  }
  const hall = new THREE.Group();
  hall.add(bake(fixed), boards());
  return hall;
}
