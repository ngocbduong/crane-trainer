// Renders a Simulation. Bridge travel b points into the screen: world z = -b.

import * as THREE from "three";
import { HALL } from "../sim/layout.js";
import { createCrane } from "./crane.js";
import { createHall } from "./hall.js";
import { createLoad } from "./loads.js";

const EYE_HEIGHT = 1.7;

/** Outline on the floor or on a truck bed, sized to the load. */
function createOutline(color) {
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color })
  );
  const fill = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false })
  );
  const group = new THREE.Group();
  group.add(lines, fill);
  return group;
}

function createArrow(color) {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), new THREE.MeshBasicMaterial({ color }));
  cone.rotation.x = Math.PI;
  return cone;
}

function createRestMarker() {
  const group = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color: 0xff7a1a, depthTest: false, transparent: true });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40), paint);
  ring.rotation.x = -Math.PI / 2;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), paint);
  dot.rotation.x = -Math.PI / 2;
  group.add(ring, dot);
  group.renderOrder = 2;
  return group;
}

export function createView(canvas, sim) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc6d6de);
  scene.fog = new THREE.Fog(0xc6d6de, 30, 75);
  scene.add(new THREE.HemisphereLight(0xeaf4fa, 0x6f7470, 2));

  // Light from above the hall: a load's shadow shows where it will come down
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.2);
  sun.position.set(3, 8.8, -HALL.length / 2 + 2);
  sun.target.position.set(0, 0, -HALL.length / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 4096);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 25, bottom: -25, near: 0.1, far: 22 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const crane = createCrane();
  scene.add(createHall(), crane.object);

  const loads = new Map();
  function reload(nextSim) {
    sim = nextSim;
    for (const mesh of loads.values()) scene.remove(mesh);
    loads.clear();
    for (const load of sim.loads) {
      const mesh = createLoad(load);
      loads.set(load, mesh);
      scene.add(mesh);
    }
  }
  reload(sim);

  const target = createOutline(0x1fae5b);
  const arrow = createArrow(0x1fae5b);
  const rest = createRestMarker();
  scene.add(target, arrow, rest);

  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 120);
  camera.rotation.order = "YXZ";

  function placeCamera({ yaw, pitch, overview }) {
    if (overview) {
      const focus = sim.attached ?? { ...sim.hook };
      camera.position.set(focus.t * 0.5 + 6.5, 6.5, Math.min(-focus.b + 11, -0.5));
      camera.lookAt(focus.t, Math.max(1, focus.y), -focus.b);
      return;
    }
    camera.position.set(sim.operator.t, EYE_HEIGHT, -sim.operator.b);
    camera.rotation.set(pitch, yaw, 0);
  }

  function placeMarkers(restPoint, time) {
    const { job } = sim;
    target.visible = arrow.visible = Boolean(job);
    rest.visible = Boolean(restPoint);
    if (restPoint) {
      const footprint = { t: restPoint.t, b: restPoint.b, w: 0.3, d: 0.3 };
      rest.position.set(restPoint.t, sim.supportHeight(footprint, sim.attached) + 0.03, -restPoint.b);
    }
    if (!job) return;
    const [t, b] = job.to;
    const y = sim.supportHeight({ t, b, w: job.w, d: job.d }, job);
    target.scale.set(job.w, 0.06, job.d);
    target.position.set(t, y + 0.04, -b);
    const goal = sim.attached ? { t, b, y: y + job.h } : { t: job.t, b: job.b, y: job.y + job.h };
    arrow.position.set(goal.t, goal.y + 1 + 0.12 * Math.sin(time * 3), -goal.b);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  function render(look, restPoint, time) {
    crane.update(sim);
    for (const [load, mesh] of loads) mesh.position.set(load.t, load.y, -load.b);
    placeMarkers(restPoint, time);
    placeCamera(look);
    renderer.render(scene, camera);
  }

  return { render, reload };
}
