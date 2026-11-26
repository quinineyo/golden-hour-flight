// Golden Hour Flight — game constants and the valley course.
// All units are metres, seconds, degrees and knots unless a name says otherwise.

export const GAME_NAME = 'Golden Hour Flight';
export const GAME_VERSION = '1.0.0';

// The valley runs along +Z. The runway lies on the valley floor from z=0 to z=900,
// centreline x=0, heading north. Rings lead out to z=6000 and back for landing.
export const WORLD = {
  runway: { x: 0, zStart: 0, zEnd: 900, halfWidth: 14, heading: 0 },
  valleyHalfWidth: 130,
  // Ring course: [x, altitude above ground (m), z]. Rings 1-5 fly out, ring 6 turns
  // the flight home; the last gate sits over the runway threshold for the landing.
  rings: [
    { x: -40, alt: 130, z: 1500 },
    { x: 120, alt: 170, z: 2500 },
    { x: -140, alt: 210, z: 3500 },
    { x: 60, alt: 190, z: 4500 },
    { x: -60, alt: 240, z: 5500 },
    { x: 0, alt: 150, z: 1100 },
  ],
  ringRadius: 26,
  // Golden hour: the sun sits low in the north-west, ahead-left on departure.
  sunAzimuthDeg: 335,
  sunElevationDeg: 12,
};

// Flight model (arcade, but with stall, drag and glide behaviour).
export const PLANE = {
  maxSpeedKts: 148,
  cruiseSpeedKts: 108,
  stallSpeedKts: 42,
  takeoffSpeedKts: 58,
  climbRateMs: 5.5,
  rollRateDegS: 95,
  pitchRateDegS: 42,
  turnRateDegS: 26,
  throttleAccel: 0.45,
  fuelCapacity: 100,
  fuelBurnPerSec: 0.055, // at full throttle; idle burns a quarter of that
  maxFuelTimeSec: 560,
  gearDownSpeedKts: 95,
};

export const SCORE = {
  ring: 500,
  ringTimeBonusPerSec: 25,
  landingBase: 1000,
  landingSmoothBonus: 600,
  centrelineBonus: 250,
};

export const COLOURS = {
  skyTop: '#2b3a6e',
  skyMid: '#e07b39',
  skyHorizon: '#f7b733',
  sunCore: '#fff3c4',
  sunGlow: '#ffb347',
  haze: '#e8a56b',
  groundLow: '#8a6b3a',
  groundHigh: '#5d7a45',
  rock: '#7a6a58',
  river: '#7fb3d5',
  runway: '#3c3f46',
  runwayMark: '#f5f2e8',
  ring: '#ffd75e',
  ringNext: '#ffe9a3',
  hudAmber: '#ffb347',
  hudGreen: '#7ee081',
  hudRed: '#ff6b5e',
};

// Screenshot presets (?shot=start|play|ring|land) used by shots.json.
export const SHOTS = {
  start: { state: 'title', plane: { x: 0, z: 260, alt: 0, heading: 0, speedKts: 0, throttle: 0 } },
  play: { state: 'flying', ringIndex: 1, plane: { x: 30, z: 2150, alt: 175, heading: 14, speedKts: 105, throttle: 0.72 } },
  ring: { state: 'flying', ringIndex: 1, plane: { x: 105, z: 2300, alt: 172, heading: 7, speedKts: 110, throttle: 0.78 } },
  land: { state: 'flying', ringIndex: 6, gearDown: true, plane: { x: -55, z: 1250, alt: 70, heading: 180, speedKts: 75, throttle: 0.3 } },
};
