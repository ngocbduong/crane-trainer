// Canvas-drawn textures, so the app needs no image files.

import * as THREE from "three";

function draw(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Worn concrete with cast joints; one tile covers 6 x 6 m. */
export function concrete() {
  const texture = draw(1024, 1024, (ctx, size) => {
    ctx.fillStyle = "#8e9191";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 40 + Math.random() * 150;
      const blot = ctx.createRadialGradient(x, y, 0, x, y, r);
      const shade = Math.random() > 0.5 ? "255,255,255" : "40,44,46";
      blot.addColorStop(0, `rgba(${shade},0.07)`);
      blot.addColorStop(1, `rgba(${shade},0)`);
      ctx.fillStyle = blot;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? "255,255,255" : "0,0,0"},0.05)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.strokeStyle = "rgba(45,48,50,0.55)";
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, size, size);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Trapezoidal wall sheeting; one tile is 1 m wide. */
export function sheeting() {
  const texture = draw(128, 8, (ctx, w, h) => {
    const fade = ctx.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, "#a9b1b5");
    fade.addColorStop(0.45, "#b7bfc3");
    fade.addColorStop(0.5, "#7f888d");
    fade.addColorStop(0.95, "#8d969b");
    fade.addColorStop(1, "#c4cbce");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Direction symbols, shared by the remote and the boards on the hall walls. */
export const SYMBOLS = {
  forward: { color: "#4f8dff", points: [[0.5, 0.16], [0.88, 0.82], [0.12, 0.82]] },
  back: { color: "#ff8a2b", circle: true },
  left: { color: "#f4f4f2", points: [[0.18, 0.18], [0.82, 0.18], [0.82, 0.82], [0.18, 0.82]] },
  right: { color: "#e94fd0", points: [[0.5, 0.08], [0.92, 0.5], [0.5, 0.92], [0.08, 0.5]] },
};

export function directionBoard(name) {
  const { color, points, circle } = SYMBOLS[name];
  return draw(256, 256, (ctx, size) => {
    ctx.fillStyle = "#17191b";
    ctx.fillRect(0, 0, size, size);
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#e9e9e6";
    ctx.strokeRect(5, 5, size - 10, size - 10);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (circle) ctx.arc(size / 2, size / 2, size * 0.33, 0, 7);
    else points.forEach(([x, y]) => ctx.lineTo((0.12 + 0.76 * x) * size, (0.12 + 0.76 * y) * size));
    ctx.fill();
  });
}

export function sign(text, background, ink = "#ffffff") {
  return draw(512, 160, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 64px Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif";
    ctx.fillText(text, w / 2, h / 2 + 4, w - 50);
  });
}

export function hazard() {
  const texture = draw(128, 128, (ctx, size) => {
    ctx.fillStyle = "#f0bc10";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#1c1e20";
    for (const x of [-size, 0, size]) {
      ctx.beginPath();
      [[0, size], [size / 2, size], [size * 1.5, 0], [size, 0]].forEach(([px, py]) => ctx.lineTo(x + px, py));
      ctx.fill();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
