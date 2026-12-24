// Rolling chart of the last seconds: bridge speed, trolley speed and swing.

const SECONDS = 12;
const TRACES = [
  { key: "bridge", color: "#ffa04a", range: 0.8 },
  { key: "trolley", color: "#45d9c5", range: 0.8 },
  { key: "swing", color: "#f2f2ee", range: 1.2 },
];

export function createScope(canvas) {
  const ctx = canvas.getContext("2d");
  let samples = [];

  return {
    add(sample) {
      if (samples.length && sample.time < samples.at(-1).time) samples = []; // new shift
      samples.push(sample);
      while (samples[0].time < sample.time - SECONDS) samples.shift();
    },
    draw() {
      const ratio = Math.min(devicePixelRatio, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#34383b";
      ctx.beginPath();
      for (const y of [0.25, 0.5, 0.75]) {
        ctx.moveTo(0, h * y);
        ctx.lineTo(w, h * y);
      }
      ctx.stroke();
      if (!samples.length) return;
      const end = samples.at(-1).time;
      ctx.lineWidth = 1.6;
      for (const { key, color, range } of TRACES) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (const s of samples) {
          ctx.lineTo(w * (1 - (end - s.time) / SECONDS), h / 2 - (Math.max(-1, Math.min(1, s[key] / range)) * h) / 2);
        }
        ctx.stroke();
      }
    },
  };
}
