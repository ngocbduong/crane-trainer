// Representative figures for a 10 t workshop crane, not datasheet values. SI units.
export const G = 9.81;
export const STEP = 1 / 120; // fixed physics step

export const CRANE = {
  ratedLoad: 10_000, // kg
  railHeight: 9, // rope suspension point above the floor
  bridge: { min: 1.5, max: 42.5, fast: 0.8, slow: 0.16 },
  trolley: { min: -7.5, max: 7.5, fast: 0.5, slow: 0.1 },
  hoist: { min: 1.5, max: 8.6, fast: 0.16, slow: 0.04, accel: 0.4 },
  driveRamp: 0.35, // how fast the speed reference may change, m/s2
  driveLimit: 0.9, // largest drive acceleration, m/s2
  brakeDecel: 1.5, // E-stop, m/s2
  swayDamping: 0.03, // air and rope friction, 1/s
  home: { bridge: 12, trolley: 0, rope: 3 },
};

export const RIGGING = {
  slingLength: 1.2,
  slingStretch: 0.03, // stretch at which a sling carries the full load
  hookReach: 0.6, // sideways distance at which the sling can still be hooked on
  operatorReach: 3.5,
};

export const LIMITS = {
  landingSpeed: 0.1, // m/s, faster is a hard landing
  landingDrift: 0.2, // m/s sideways at touchdown
  sidePull: 0.4, // m between hook and lifting lug when the sling goes tight
  placement: 0.4, // m from the centre of the target
  dangerMargin: 0.5, // m around a suspended load
};
