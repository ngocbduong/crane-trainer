import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const cache = new Map();

export function material(color, roughness = 0.75, metalness = 0.1) {
  const key = `${color}-${roughness}-${metalness}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return cache.get(key);
}

function place(geometry, surface, x, y, z) {
  const mesh = new THREE.Mesh(geometry, typeof surface === "number" ? material(surface) : surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** `surface` is a colour or a material. */
export const box = (w, h, d, surface, x = 0, y = 0, z = 0) => place(new THREE.BoxGeometry(w, h, d), surface, x, y, z);

export const cylinder = (radius, length, surface, x = 0, y = 0, z = 0) =>
  place(new THREE.CylinderGeometry(radius, radius, length, 24), surface, x, y, z);

/** A cylinder lying along x or z. */
export function roller(axis, radius, length, surface, x, y, z) {
  const mesh = cylinder(radius, length, surface, x, y, z);
  mesh.rotation[axis === "x" ? "z" : "x"] = Math.PI / 2;
  return mesh;
}

/** Merges a static group into one mesh per material, which keeps thousands of parts cheap to draw. */
export function bake(group) {
  group.updateMatrixWorld(true);
  const byMaterial = new Map();
  group.traverse((node) => {
    if (!node.isMesh) return;
    const key = `${node.material.uuid}/${node.castShadow}`;
    if (!byMaterial.has(key)) byMaterial.set(key, { material: node.material, castShadow: node.castShadow, parts: [] });
    byMaterial.get(key).parts.push(node.geometry.clone().applyMatrix4(node.matrixWorld));
  });
  const baked = new THREE.Group();
  for (const { material: surface, castShadow, parts } of byMaterial.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), surface);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    baked.add(mesh);
  }
  return baked;
}
