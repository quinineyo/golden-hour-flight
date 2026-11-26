// Golden Hour Flight — valley terrain: a seeded heightfield, a winding river,
// and the camera maths that turn world points into screen points.

// A tiny deterministic value-noise field, so the valley is the same every run.
function makeNoise(seed) {
  const perm = new Uint8Array(512);
  let s = seed >>> 0;
  const next = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const base = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  const value = (ix, iz) => perm[(perm[ix & 255] + iz) & 255] / 255;
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const a = value(ix, iz), b = value(ix + 1, iz);
    const c = value(ix, iz + 1), d = value(ix + 1, iz + 1);
    const u = fade(fx), v = fade(fz);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
}

const noise = makeNoise(20261126);

export function groundHeight(x, z) {
  // Valley floor near the centreline, hills rising on both sides.
  const dist = Math.abs(x);
  const valley = Math.min(1, Math.max(0, (dist - 130) / 420));
  const hills =
    noise(x * 0.004, z * 0.004) * 90 +
    noise(x * 0.011 + 40, z * 0.011) * 42 +
    noise(x * 0.03 + 90, z * 0.03) * 12;
  let h = 4 + valley * (60 + Math.max(0, hills));
  // The runway strip is graded flat.
  if (Math.abs(x) < 60 && z > -120 && z < 1020) {
    const t = Math.min(1, Math.min((Math.abs(x) - 40) / 20, (Math.min(z + 120, 1020 - z)) / 120));
    h = h * Math.max(0, t);
  }
  return h;
}

// The river meanders down the eastern side of the valley.
export function riverX(z) {
  return 150 + 70 * Math.sin(z * 0.0009) + 35 * Math.sin(z * 0.0023 + 1.7);
}

export function riverWidth(z) {
  return 26 + 8 * Math.sin(z * 0.0016 + 0.5);
}

// Camera: position, heading (deg, 0 = +Z), pitch (deg, positive = nose up),
// roll (deg). Returns a function that projects a world point to screen space
// (or null when behind the camera), plus the forward vector for culling.
export function makeCamera(pos, headingDeg, pitchDeg, rollDeg, width, height, fovDeg = 72) {
  const h = (headingDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  const r = (rollDeg * Math.PI) / 180;
  const forward = {
    x: Math.sin(h) * Math.cos(p),
    y: Math.sin(p),
    z: Math.cos(h) * Math.cos(p),
  };
  const right0 = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
  const up0 = {
    x: -Math.sin(h) * Math.sin(p),
    y: Math.cos(p),
    z: -Math.cos(h) * Math.sin(p),
  };
  const cosR = Math.cos(r), sinR = Math.sin(r);
  const right = {
    x: right0.x * cosR + up0.x * sinR,
    y: right0.y * cosR + up0.y * sinR,
    z: right0.z * cosR + up0.z * sinR,
  };
  const up = {
    x: up0.x * cosR - right0.x * sinR,
    y: up0.y * cosR - right0.y * sinR,
    z: up0.z * cosR - right0.z * sinR,
  };
  const f = (height / 2) / Math.tan((fovDeg * Math.PI) / 360);
  const project = (wx, wy, wz) => {
    const dx = wx - pos.x, dy = wy - pos.y, dz = wz - pos.z;
    const cx = dx * right.x + dy * right.y + dz * right.z;
    const cy = dx * up.x + dy * up.y + dz * up.z;
    const cz = dx * forward.x + dy * forward.y + dz * forward.z;
    if (cz < 1.5) return null;
    return { x: width / 2 + (f * cx) / cz, y: height / 2 - (f * cy) / cz, depth: cz };
  };
  return { project, forward, f };
}

// Smooth-step mix used for haze and shading.
export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mixColour(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}

export function rgb(c) {
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
