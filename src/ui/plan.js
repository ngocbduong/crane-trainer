// Plan view of the hall: crane, load, target, operator and predicted stop zone.

import { HALL, OBSTACLES, SURROUNDINGS } from "../sim/layout.js";

const COLORS = { obstacle: "#51636d", load: "#c9d3d8", job: "#ffffff", target: "#3ddc84", crane: "#f2b705", operator: "#6cc5ff", rest: "#ff8a3d" };

export function createPlan(canvas) {
  const ctx = canvas.getContext("2d");

  return function draw(sim, restPoint, yaw) {
    const ratio = Math.min(devicePixelRatio, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
      canvas.width = width * ratio;
      canvas.height = height * ratio;
    }
    // The hall is drawn lying down: bridge travel runs left to right
    const scale = Math.min(width / HALL.length, height / (2 * HALL.halfWidth));
    const x = (b) => b * scale;
    const y = (t) => height / 2 + t * scale;
    const rect = ({ t, b, w, d }) => ctx.rect(x(b - d / 2), y(t - w / 2), d * scale, w * scale);
    const fill = (item, color) => {
      ctx.beginPath();
      rect(item);
      ctx.fillStyle = color;
      ctx.fill();
    };

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const item of [...SURROUNDINGS, ...OBSTACLES]) fill(item, COLORS.obstacle);
    for (const load of sim.loads) fill(load, load === sim.job ? COLORS.job : COLORS.load + "66");

    ctx.lineWidth = 2;
    if (sim.job) {
      ctx.beginPath();
      rect({ t: sim.job.to[0], b: sim.job.to[1], w: sim.job.w, d: sim.job.d });
      ctx.strokeStyle = COLORS.target;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(x(sim.bridge.x), y(-HALL.halfWidth));
    ctx.lineTo(x(sim.bridge.x), y(HALL.halfWidth));
    ctx.strokeStyle = COLORS.crane;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x(sim.hook.b), y(sim.hook.t), 4, 0, 7);
    ctx.fillStyle = COLORS.crane;
    ctx.fill();

    if (restPoint) {
      ctx.strokeStyle = COLORS.rest;
      ctx.lineWidth = 0.75;
      fill(restPoint.path, COLORS.rest + "18");
      ctx.stroke();
      ctx.lineWidth = 2;
      fill(restPoint.zone, COLORS.rest + "55");
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(x(sim.operator.b), y(sim.operator.t));
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-4, 4.5);
    ctx.fillStyle = COLORS.operator;
    ctx.fill();
    ctx.restore();
  };
}
