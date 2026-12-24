// The hall seen from above. t = trolley direction (left/right), b = bridge direction (along the hall).
// Boxes are { t, b, w (along t), d (along b), h, base }.

export const HALL = { halfWidth: 11, length: 44, height: 11.5 };

export const OBSTACLES = [
  { id: "truck-in", kind: "truck", t: -5, b: 8, w: 2.8, d: 8, h: 1.1 },
  { id: "truck-out", kind: "truck", t: 5.5, b: 8, w: 2.8, d: 8, h: 1.1 },
  { id: "mill", kind: "machine", t: -4, b: 26, w: 3, d: 3.6, h: 2.3 },
  { id: "office", kind: "office", t: 7.5, b: 39, w: 3.4, d: 5, h: 2.8 },
];

const load = (kind, mass, w, d, h) => ({ kind, mass, w, d, h });

export const JOBS = [
  { name: "Gearbox housing", ...load("housing", 1800, 1.6, 1.6, 1.2), from: [-5, 10], to: [3, 15], fromLabel: "Inbound truck", toLabel: "Bay A" },
  { name: "Steel coil", ...load("coil", 4200, 1.4, 1.6, 1.4), from: [-5, 6.5], to: [5, 20.5], fromLabel: "Inbound truck", toLabel: "Bay B" },
  { name: "Machine base", ...load("base", 7500, 2.2, 2.2, 1.1), from: [-4, 20], to: [-4, 32], fromLabel: "Bay C", toLabel: "Assembly" },
  { name: "Bar bundle", ...load("bars", 3000, 0.8, 3.6, 0.6), from: [4, 26], to: [0, 36], fromLabel: "Bay D", toLabel: "Saw" },
  { name: "Press die", ...load("die", 9200, 2, 1.8, 1.3), from: [4.5, 32], to: [-5, 38], fromLabel: "Bay E", toLabel: "Press" },
  { name: "Shipping crate", ...load("crate", 2600, 1.8, 2.2, 1.6), from: [0, 30], to: [5.5, 9], fromLabel: "Packing", toLabel: "Outbound truck" },
];

const PAD_HEIGHT = 0.15;

const onTruck = ([t, b]) => OBSTACLES.some((o) => o.kind === "truck" && Math.abs(o.t - t) < o.w / 2 && Math.abs(o.b - b) < o.d / 2);

export const PADS = JOBS.flatMap((job, index) =>
  [job.from, job.to]
    .filter((spot) => !onTruck(spot))
    .map(([t, b]) => ({ id: `pad-${index}-${t}-${b}`, kind: "pad", t, b, w: job.w + 0.8, d: job.d + 0.4, h: PAD_HEIGHT }))
);

export const overlaps = (a, c, margin = 0) =>
  Math.abs(a.t - c.t) < (a.w + c.w) / 2 + margin && Math.abs(a.b - c.b) < (a.d + c.d) / 2 + margin;
