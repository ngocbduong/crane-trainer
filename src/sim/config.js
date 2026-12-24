// Representative figures for a 10 t double-girder workshop crane, not datasheet values. SI units.
export const G = 9.81;
export const STEP = 1 / 120; // fixed physics step

export const CRANE = {
  ratedLoad: 10_000, // kg
  railHeight: 16, // rope suspension point above the floor
  bridge: { min: 3, max: 53, slow: 0.08 },
  trolley: { min: -9.5, max: 9.5, slow: 0.05 },
  hoist: { min: 2, max: 15.7, fast: 0.12, slow: 0.03, accel: 0.2 },
  slowZone: 2.5, // slow speed only this close to the end of travel
  driveLimit: 0.7, // largest drive acceleration, m/s2
  brakeDecel: 0.9, // E-stop, m/s2
  swayDamping: 0.03, // air and rope friction, 1/s
  stopMargin: 0.04, // m added around the simulated stop zone
  home: { bridge: 16, trolley: 0, rope: 10.5 },
};

/**
 * How bridge and trolley answer the remote. Speeds in m/s; `ramp` is how fast the speed reference
 * may change, m/s2.
 */
export const DRIVES = {
  workshop: { control: "feedback", bridge: 0.67, trolley: 0.4, ramp: 0.25 },
  // Fitted to 314 stops of a real crane with a rope of about 3 m, see "Two cranes" in the README
  measured: {
    control: "shaping",
    bridge: 0.54,
    trolley: 0.43,
    ramp: 0.12,
    lag: 0.05, // s
    shaperLength: 0.7, // rope length the shaper assumes, as a share of the real one
    // After a stop: speed = gain * sway angle * sqrt(g * rope length), until `time` s after the release
    follow: { bridge: { gain: 0.3, time: 7 }, trolley: { gain: 0.265, time: 5.85 } },
    // Stop prediction, learned from simulated stops by tools/learn-blend.mjs. Widths of the stop
    // zone to each side: metres, and metres per metre of rope
    blend: {
      delay: 0.0625, // s
      lengthShare: 0.675,
      correction: 1.0437,
      maxGap: 0.159, // m/s
      widthOn: [0.084, 0.025],
      widthOff: [0.032, 0.0575],
    },
  },
};

export const RIGGING = {
  slingLength: 1.4,
  slingStretch: 0.03, // stretch at which a sling carries the full load
  hookReach: 0.6, // sideways distance at which the sling can still be hooked on
  operatorReach: 3.5,
  reachHeight: 2, // highest sling the operator can reach above their feet
};

export const OPERATOR = { size: 0.4, height: 1.8, eye: 1.7, speed: 1.7, stepUp: 0.35 };

export const LIMITS = {
  landingSpeed: 0.07, // m/s, faster is a hard landing
  landingDrift: 0.2, // m/s sideways at touchdown
  sidePull: 0.4, // m between hook and lifting lug when the sling goes tight
  placement: 0.3, // m from the centre of the target
  dangerMargin: 0.3, // m around a suspended load
};
