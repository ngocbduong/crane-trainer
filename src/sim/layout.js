// The hall seen from above. t = trolley direction (left/right), b = bridge direction (along the hall).
// Boxes are { t, b, w (along t), d (along b), h }, all standing on the floor.
// Material flows along the hall: receiving, raw storage, machining, assembly, shipping.

export const HALL = { halfWidth: 14, length: 60, height: 20 };

const item = (kind, t, b, w, d, h) => ({ kind, t, b, w, d, h });

export const STATIONS = [
  item("trailer", 6, 8, 2.6, 12, 1.1),
  item("table", 4.6, 23, 1.4, 1.8, 0.8),
  item("cnc", -8.2, 24, 3, 4, 2.7),
  item("stand", -4.6, 24, 1.8, 2.4, 0.9),
  item("cnc", -8.2, 31.5, 3, 4, 2.7),
  item("stand", -4.6, 31.5, 1.8, 2.4, 0.9),
  item("saw", 8.5, 27, 1.4, 5, 1.4),
  item("rollers", 5.8, 27, 1.1, 4.6, 0.9),
  item("stand", 4.6, 39, 2.2, 2.8, 0.5),
];

export const PROPS = [
  item("forklift", -7.6, 11, 1.3, 2.8, 2.1),
  item("bench", -10, 6, 0.8, 2.6, 0.95),
  item("cabinet", -10.2, 16, 0.6, 1.1, 1.8),
  item("cabinet", -10.2, 17.3, 0.6, 1.1, 1.8),
  item("cart", -6.2, 28, 0.6, 0.9, 0.9),
  item("cart", 2.6, 27.5, 0.6, 0.9, 0.9),
  item("fence", 10, 27, 0.1, 6, 1.1),
  item("fence", 8.7, 24, 2.5, 0.1, 1.1),
  item("fence", 8.7, 30, 2.5, 0.1, 1.1),
  item("bench", 9.8, 36, 0.8, 2.6, 0.95),
  item("cabinet", 10, 39, 0.6, 1.1, 1.8),
  item("bin", 9.6, 42, 1, 1.2, 0.8),
  item("bin", 9.6, 43.6, 1, 1.2, 0.8),
  item("palletstack", -8.6, 40, 1.2, 1.2, 1.4),
  item("palletstack", -8.6, 42, 1.2, 1.2, 0.9),
  item("bench", -10, 48, 0.8, 2.6, 0.95),
];

/** Outside the hook's reach; scenery that the operator cannot walk through. */
export const SURROUNDINGS = [];
for (let b = 2.5; b < HALL.length; b += 5.5) {
  for (const side of [-1, 1]) SURROUNDINGS.push(item("column", side * 11.9, b, 0.8, 0.8, 15));
}
for (let b = 5.25; b < 52; b += 5.5) {
  for (const side of [-1, 1]) SURROUNDINGS.push(item("rack", side * 13.1, b, 1.3, 4.9, 5.2));
}
SURROUNDINGS.push(item("cnc", -7, 57, 3.4, 3, 2.7), item("office", 6.5, 57, 6, 3.6, 3), item("palletstack", 0, 57.8, 1.2, 1.2, 1.4));

const load = (kind, mass, w, d, h) => ({ kind, mass, w, d, h });

export const JOBS = [
  { name: "Pump casing", ...load("housing", 2100, 1.2, 1.6, 1.1), from: [6, 11], to: [4.6, 18.5], fromLabel: "Trailer", toLabel: "Raw storage" },
  { name: "Rotor hub", ...load("hub", 3400, 1.4, 1.7, 0.9), from: [-4.6, 31.5], to: [-4.6, 39], fromLabel: "Mill 2", toLabel: "Assembly left" },
  { name: "Machine bed", ...load("bed", 6800, 1.5, 3, 1), from: [-4.6, 17], to: [-4.6, 31.5], fromLabel: "Raw storage", toLabel: "Mill 2" },
  { name: "Clamping plate", ...load("plate", 900, 1.1, 1.4, 0.25), from: [4.6, 23], to: [-4.6, 24], fromLabel: "Fixture table", toLabel: "Mill 1" },
  { name: "Bar stock", ...load("bars", 2400, 0.5, 4, 0.4), from: [7.9, 19], to: [5.8, 27], fromLabel: "Raw storage", toLabel: "Saw rollers" },
  { name: "Gear unit", ...load("gearunit", 8600, 1.6, 2.4, 1.6), from: [4.6, 39], to: [4.6, 47], fromLabel: "Assembly right", toLabel: "Shipping" },
  { name: "Export crate", ...load("crate", 1300, 1.2, 1.6, 1.1), from: [-4.6, 47], to: [6, 5], fromLabel: "Shipping", toLabel: "Trailer" },
];

export const overlaps = (a, c, margin = 0) =>
  Math.abs(a.t - c.t) < (a.w + c.w) / 2 + margin && Math.abs(a.b - c.b) < (a.d + c.d) / 2 + margin;

const onStation = ([t, b]) => STATIONS.some((s) => overlaps({ t, b, w: 0, d: 0 }, s));

export const PADS = JOBS.flatMap((job) =>
  [job.from, job.to].filter((spot) => !onStation(spot)).map(([t, b]) => item("pad", t, b, job.w + 0.7, job.d + 0.4, 0.15))
);

/** Access platform with stairs, for loads whose sling is out of reach from the floor. */
function platform({ t, b, w, d, h, stairs }) {
  const RISE = 0.25;
  const TREAD = 0.4;
  const RAIL = 0.06;
  const parts = [{ ...item("deck", t, b, w, d, h), walkable: true }];
  const rails = (at, depth, top) => {
    for (const side of [-1, 1]) parts.push({ ...item("rail", t + side * (w / 2 - RAIL / 2), at, RAIL, depth, top + 1.1), floor: top });
  };
  rails(b, d, h);
  parts.push({ ...item("rail", t, b - stairs * (d / 2 - RAIL / 2), w, RAIL, h + 1.1), floor: h });
  for (let i = 1; i < Math.round(h / RISE); i++) {
    const at = b + stairs * (d / 2 + (i - 0.5) * TREAD);
    const top = h - i * RISE;
    parts.push({ ...item("tread", t, at, w, TREAD, top), walkable: true });
    rails(at, TREAD, top);
  }
  return { t, b, w, d, h, parts };
}

// stairs: +1 leads down towards the far end of the hall, -1 towards the start
export const PLATFORMS = [
  platform({ t: 4, b: 8, w: 1.2, d: 8, h: 1, stairs: 1 }),
  platform({ t: 2.7, b: 39, w: 1.2, d: 2, h: 1, stairs: -1 }),
];

export const PLATFORM_PARTS = PLATFORMS.flatMap((p) => p.parts);
export const OBSTACLES = [...STATIONS, ...PROPS, ...PLATFORM_PARTS];

/** The deck from which a load at this spot can be reached, if there is one. */
export const platformFor = ([t, b]) =>
  PLATFORMS.find((p) => Math.abs(p.t - t) < 2.6 && Math.abs(p.b - b) <= p.d / 2) ?? null;
