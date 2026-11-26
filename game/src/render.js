// Golden Hour Flight — scene rendering: golden-hour sky, the valley mesh,
// the river, the runway, the glowing gates and the aircraft in chase view.
// Everything is drawn on one 2D canvas; no images are loaded.

import { COLOURS, WORLD } from './config.js';
import { groundHeight, riverX, riverWidth, makeCamera, clamp01, lerp, mixColour, rgb, hexToRgb } from './terrain.js';

const SKY_TOP = hexToRgb(COLOURS.skyTop);
const SKY_MID = hexToRgb(COLOURS.skyMid);
const SKY_HOR = hexToRgb(COLOURS.skyHorizon);
const HAZE = hexToRgb(COLOURS.haze);
const GROUND_LOW = hexToRgb(COLOURS.groundLow);
const GROUND_HIGH = hexToRgb(COLOURS.groundHigh);
const ROCK = hexToRgb(COLOURS.rock);
const RIVER = hexToRgb(COLOURS.river);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  render(state) {
    const { ctx } = this;
    const w = this.canvas.width, h = this.canvas.height;
    this.time = state.clock;
    const plane = state.plane;
    const pos = plane.worldPosition();
    // Chase camera: behind and above the aircraft, looking along its heading.
    const hRad = (plane.heading * Math.PI) / 180;
    const camPos = {
      x: pos.x - Math.sin(hRad) * 13,
      y: pos.y + 4.2,
      z: pos.z - Math.cos(hRad) * 13,
    };
    const cam = makeCamera(camPos, plane.heading, plane.pitch * 0.55, plane.roll * 0.55, w, h);
    this.drawSky(ctx, w, h, plane, cam);
    this.drawDistantRidges(ctx, w, h, plane);
    this.drawTerrain(ctx, w, h, cam, plane);
    this.drawRiver(ctx, cam);
    this.drawRunway(ctx, cam);
    this.drawRings(ctx, cam, state.course);
    this.drawPlane(ctx, w, h, plane);
    this.drawCockpitFrame(ctx, w, h);
  }

  drawSky(ctx, w, h, plane, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(SKY_TOP));
    g.addColorStop(0.45, rgb(SKY_MID));
    g.addColorStop(0.72, rgb(SKY_HOR));
    g.addColorStop(1, rgb(HAZE));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // The sun hangs low in the west, ahead-left on departure. Project it from
    // a far point along its azimuth and elevation.
    const sunH = (WORLD.sunAzimuthDeg * Math.PI) / 180;
    const sunE = (WORLD.sunElevationDeg * Math.PI) / 180;
    const sp = {
      x: Math.sin(sunH) * Math.cos(sunE) * 90000,
      y: Math.sin(sunE) * 90000,
      z: Math.cos(sunH) * Math.cos(sunE) * 90000,
    };
    const p = cam.project(sp.x, sp.y, sp.z);
    if (p) {
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 220);
      glow.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
      glow.addColorStop(0.18, 'rgba(255, 179, 71, 0.55)');
      glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 220, p.y - 220, 440, 440);
      ctx.fillStyle = COLOURS.sunCore;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slow clouds: soft, warm puffs drifting across the sky.
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#ffdfae';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 317 + this.time * 6) % (w + 400)) - 200;
      const cy = 60 + ((i * 89) % 150) - plane.pitch * 2;
      const s = 60 + ((i * 53) % 90);
      ctx.beginPath();
      ctx.ellipse(cx, cy, s, s * 0.26, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.45, cy + s * 0.08, s * 0.6, s * 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - s * 0.5, cy + s * 0.1, s * 0.55, s * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawDistantRidges(ctx, w, h, plane) {
    // Two layered ridge silhouettes whose height follows the camera pitch,
    // so the horizon always feels far away.
    const horizonY = h * 0.52 - plane.pitch * 4;
    const ridge = (base, amp, colour, phase) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, horizonY + base);
      for (let x = 0; x <= w; x += 24) {
        const y = horizonY + base
          + Math.sin(x * 0.006 + phase) * amp
          + Math.sin(x * 0.017 + phase * 2.3) * amp * 0.4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };
    ridge(-8, 26, 'rgba(122, 74, 110, 0.55)', 1.2);
    ridge(26, 18, 'rgba(94, 58, 92, 0.75)', 4.1);
  }

  drawTerrain(ctx, w, h, cam, plane) {
    // A projected heightfield grid ahead of the camera, painted back to front.
    const pos = plane.worldPosition();
    const hRad = (plane.heading * Math.PI) / 180;
    const fwdX = Math.sin(hRad), fwdZ = Math.cos(hRad);
    const rightX = Math.cos(hRad), rightZ = -Math.sin(hRad);
    const stepX = 90, stepZ = 110;
    const halfSpan = 9;
    const rows = 26;
    const startZ = pos.z - 120;
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      const along = startZ + r * stepZ;
      const row = [];
      for (let c = -halfSpan; c <= halfSpan; c++) {
        const d = along - pos.z; // forward distance from the aircraft
        const lat = c * stepX;
        const wx = pos.x + fwdX * d + rightX * lat;
        const wz = pos.z + fwdZ * d + rightZ * lat;
        const wy = groundHeight(wx, wz);
        row.push({ p: cam.project(wx, wy, wz), x: wx, z: wz, y: wy });
      }
      grid.push(row);
    }
    // Paint far rows first so near ground overlaps them.
    for (let r = rows - 1; r >= 0; r--) {
      for (let c = 0; c < grid[r].length - 1; c++) {
        const a = grid[r][c], b = grid[r][c + 1];
        const a2 = grid[r + 1][c], b2 = grid[r + 1][c + 1];
        if (!a.p || !b.p || !a2.p || !b2.p) continue;
        const midX = (a.x + b2.x) / 2, midZ = (a.z + b2.z) / 2, midY = (a.y + b2.y) / 2;
        const depth = Math.hypot(midX - pos.x, midZ - pos.z);
        const hazeT = clamp01(depth / 4200);
        const slope = clamp01((midY - 4) / 130);
        let base = mixColour(GROUND_LOW, GROUND_HIGH, slope);
        if (midY > 120) base = mixColour(base, ROCK, clamp01((midY - 120) / 90));
        // Warm sun from the west: faces turned toward -x catch more light.
        const sunSide = clamp01(0.5 - (a.x - b.x) / 260);
        base = base.map((v, i) => Math.round(lerp(v, [255, 190, 110][i], sunSide * 0.12)));
        const col = mixColour(base, HAZE, hazeT * 0.75);
        ctx.fillStyle = rgb(col);
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y);
        ctx.lineTo(b.p.x, b.p.y);
        ctx.lineTo(b2.p.x, b2.p.y);
        ctx.lineTo(a2.p.x, a2.p.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawRiver(ctx, cam) {
    // The river as a ribbon of projected quads hugging the terrain.
    ctx.save();
    for (let z = -200; z < 7200; z += 90) {
      const rx = riverX(z);
      const hw = riverWidth(z) / 2;
      const y = groundHeight(rx, z) + 1.5;
      const a = cam.project(rx - hw, y, z);
      const b = cam.project(rx + hw, y, z);
      const c = cam.project(rx + hw, groundHeight(rx + hw, z + 90) + 1.5, z + 90);
      const d = cam.project(rx - hw, groundHeight(rx - hw, z + 90) + 1.5, z + 90);
      if (!a || !b || !c || !d) continue;
      ctx.fillStyle = 'rgba(110, 160, 195, 0.75)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawRunway(ctx, cam) {
    const r = WORLD.runway;
    const g0 = groundHeight(r.x, r.zStart) + 0.6;
    const corners = [
      cam.project(r.x - r.halfWidth, g0, r.zStart),
      cam.project(r.x + r.halfWidth, g0, r.zStart),
      cam.project(r.x + r.halfWidth, g0, r.zEnd),
      cam.project(r.x - r.halfWidth, g0, r.zEnd),
    ];
    if (corners.some((p) => !p)) return;
    ctx.fillStyle = COLOURS.runway;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    corners.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fill();
    // Centreline dashes and threshold bars.
    ctx.fillStyle = COLOURS.runwayMark;
    for (let z = r.zStart + 60; z < r.zEnd - 40; z += 90) {
      const a = cam.project(r.x - 1.2, g0 + 0.15, z);
      const b = cam.project(r.x + 1.2, g0 + 0.15, z);
      const c = cam.project(r.x + 1.2, g0 + 0.15, z + 42);
      const d = cam.project(r.x - 1.2, g0 + 0.15, z + 42);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    // Edge lights: small amber dots down both sides.
    ctx.fillStyle = COLOURS.hudAmber;
    for (let z = r.zStart + 20; z <= r.zEnd; z += 100) {
      for (const side of [-1, 1]) {
        const p = cam.project(r.x + side * (r.halfWidth + 2), g0 + 0.4, z);
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawRings(ctx, cam, course) {
    course.rings.forEach((ring, i) => {
      const isNext = i === course.nextIndex;
      const p = cam.project(ring.x, ring.y, ring.z);
      if (!p) return;
      // Project the rim as a circle in the plane facing the course direction.
      const radius = WORLD.ringRadius;
      const pts = [];
      for (let a = 0; a < 24; a++) {
        const t = (a / 24) * Math.PI * 2;
        // The gate stands upright, facing along the valley (its normal is +Z).
        const q = cam.project(ring.x + Math.cos(t) * radius, ring.y + Math.sin(t) * radius, ring.z);
        if (q) pts.push(q);
      }
      if (pts.length < 8) return;
      ctx.save();
      ctx.globalAlpha = ring.passed ? 0.25 : isNext ? 0.95 : 0.55;
      ctx.fillStyle = isNext ? 'rgba(255, 215, 94, 0.18)' : 'rgba(255, 233, 163, 0.10)';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((q) => ctx.lineTo(q.x, q.y));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isNext ? COLOURS.ringNext : COLOURS.ring;
      ctx.lineWidth = isNext ? 5 : 3;
      ctx.shadowColor = COLOURS.ring;
      ctx.shadowBlur = isNext ? 18 : 6;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((q) => ctx.lineTo(q.x, q.y));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      // Gate number and, for the next gate, its distance.
      ctx.save();
      ctx.fillStyle = isNext ? '#fff3c4' : 'rgba(255, 243, 196, 0.75)';
      ctx.font = `bold ${Math.max(13, 22 - p.depth * 0.004)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), p.x, p.y - radius * 0.55 * (600 / Math.max(200, p.depth)));
      ctx.restore();
    });
  }

  drawPlane(ctx, w, h, plane) {
    // Chase view: the aircraft drawn in screen space, banking with its roll,
    // sitting low-centre so the runway or the next gate stays in sight.
    const cx = w / 2, cy = h * 0.62;
    const scale = Math.min(w, h) / 720;
    ctx.save();
    ctx.translate(cx, cy + plane.pitch * 1.2 * scale);
    ctx.rotate((-plane.roll * Math.PI) / 180);
    ctx.scale(scale, scale);
    // Soft shadow under the aircraft.
    ctx.fillStyle = 'rgba(20, 12, 8, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 66, 150, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Main wings.
    ctx.fillStyle = '#f2e8d5';
    ctx.strokeStyle = '#b98a3e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -6);
    ctx.lineTo(-190, 26);
    ctx.lineTo(-186, 40);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(190, 26);
    ctx.lineTo(186, 40);
    ctx.lineTo(8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing tips, gold.
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-192, 24, 10, 18);
    ctx.fillRect(182, 24, 10, 18);
    // Tailplane and fin.
    ctx.fillStyle = '#e8dcc2';
    ctx.beginPath();
    ctx.moveTo(-52, -52);
    ctx.lineTo(-96, -34);
    ctx.lineTo(-92, -24);
    ctx.lineTo(-46, -38);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(52, -52);
    ctx.lineTo(96, -34);
    ctx.lineTo(92, -24);
    ctx.lineTo(46, -38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8442c';
    ctx.beginPath();
    ctx.moveTo(-6, -58);
    ctx.lineTo(-16, -96);
    ctx.lineTo(2, -104);
    ctx.lineTo(10, -60);
    ctx.closePath();
    ctx.fill();
    // Fuselage, seen from behind: tapered, cream with a red cheatline.
    const body = ctx.createLinearGradient(0, -110, 0, 40);
    body.addColorStop(0, '#fdf6e3');
    body.addColorStop(1, '#e3cfa5');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-16, -64);
    ctx.quadraticCurveTo(-26, 0, -12, 44);
    ctx.lineTo(12, 44);
    ctx.quadraticCurveTo(26, 0, 16, -64);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b98a3e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#c8442c';
    ctx.fillRect(-15, -8, 30, 7);
    // Tail light, lit.
    ctx.fillStyle = '#ff5a4a';
    ctx.shadowColor = '#ff5a4a';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, -62, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Registration and sun glint.
    ctx.fillStyle = '#7a5a28';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N-GOLD', 0, 30);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-8, -30, 4, 26, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCockpitFrame(ctx, w, h) {
    // A soft canopy frame at the screen edges: the pilot is inside the cockpit.
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.16);
    g.addColorStop(0, 'rgba(24, 18, 26, 0.85)');
    g.addColorStop(1, 'rgba(24, 18, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h * 0.16);
    ctx.fillStyle = 'rgba(24, 18, 26, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.09, 0);
    ctx.lineTo(w * 0.05, h * 0.2);
    ctx.lineTo(0, h * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.91, 0);
    ctx.lineTo(w * 0.95, h * 0.2);
    ctx.lineTo(w, h * 0.24);
    ctx.closePath();
    ctx.fill();
  }
}
