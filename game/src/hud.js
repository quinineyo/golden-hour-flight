// Golden Hour Flight — the instrument panel and the HUD.
// Round dials with lit needles (airspeed, altimeter, attitude, fuel), a
// heading tape, and the big ALT / SPD / HDG readouts the brief asks for.

import { COLOURS } from './config.js';

const AMBER = COLOURS.hudAmber;
const GREEN = COLOURS.hudGreen;
const RED = COLOURS.hudRed;

function fmt(n, digits = 0) {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export class Hud {
  constructor() {}

  draw(ctx, w, h, state) {
    const plane = state.plane;
    const course = state.course;
    this.drawTopBar(ctx, w, plane, course, state);
    if (state.phase === 'flying' || state.phase === 'paused') {
      this.drawPanel(ctx, w, h, plane, course, state);
      this.drawTargetArrow(ctx, w, h, plane, course);
    }
    if (course.message && state.clock < course.messageUntil) {
      ctx.save();
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3c4';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 8;
      ctx.fillText(course.message, w / 2, h * 0.24);
      ctx.restore();
    }
    if (state.phase === 'title') this.drawTitle(ctx, w, h, state);
    if (state.phase === 'landed') this.drawEndCard(ctx, w, h, state, true);
    if (state.phase === 'crashed') this.drawEndCard(ctx, w, h, state, false);
    if (state.phase === 'paused') this.drawPaused(ctx, w, h);
  }

  drawTopBar(ctx, w, plane, course, state) {
    ctx.save();
    ctx.textBaseline = 'middle';
    // ALT left, SPD right, HDG centre.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(20, 14, 10, 0.45)';
    ctx.fillRect(14, 12, 150, 54);
    ctx.fillRect(w - 164, 12, 150, 54);
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText('ALT  FT', 24, 26);
    ctx.fillText('SPD  KT', w - 154, 26);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(fmt(plane.altitudeFt()), 24, 48);
    ctx.textAlign = 'right';
    ctx.fillText(fmt(plane.speedKts), w - 24, 48);
    // Heading tape across the top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 14, 10, 0.45)';
    ctx.fillRect(w / 2 - 130, 12, 260, 54);
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText('HDG', w / 2, 26);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(`${String(Math.round(plane.heading)).padStart(3, '0')}°`, w / 2, 48);
    // Score and gate progress.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(`SCORE ${fmt(course.score)}`, 24, 88);
    ctx.fillText(`GATES ${course.ringsPassed}/${course.rings.length}`, 24, 110);
    ctx.textAlign = 'right';
    const fuelPct = Math.round((plane.fuel / 100) * 100);
    ctx.fillStyle = fuelPct > 25 ? GREEN : RED;
    ctx.fillText(`FUEL ${fuelPct}%`, w - 24, 88);
    ctx.fillStyle = plane.engineRunning ? GREEN : RED;
    ctx.fillText(plane.engineRunning ? 'ENGINE ON' : 'ENGINE OFF', w - 24, 110);
    if (plane.stalled) {
      ctx.textAlign = 'center';
      ctx.fillStyle = RED;
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText('⚠ STALL — NOSE DOWN, ADD POWER', w / 2, 96);
    }
    ctx.restore();
  }

  drawPanel(ctx, w, h, plane, course, state) {
    const panelH = 118;
    const y0 = h - panelH;
    ctx.save();
    // Panel back: dark wood with a warm backlight glow.
    const g = ctx.createLinearGradient(0, y0, 0, h);
    g.addColorStop(0, 'rgba(38, 26, 20, 0.92)');
    g.addColorStop(1, 'rgba(16, 10, 8, 0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, panelH);
    ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.fillRect(0, y0, w, 2);
    const cy = y0 + panelH / 2 + 4;
    const cx = w / 2;
    this.dial(ctx, cx - 250, cy, 42, 'AIRSPEED', fmt(plane.speedKts), 0, 160, plane.speedKts, 'KT');
    this.dial(ctx, cx - 140, cy, 42, 'ALTITUDE', fmt(plane.altitudeFt()), 0, 3000, plane.altitudeFt(), 'FT');
    this.attitude(ctx, cx, cy, 44, plane);
    this.dial(ctx, cx + 140, cy, 42, 'VERT SPEED', `${plane.verticalSpeedMs >= 0 ? '+' : ''}${plane.verticalSpeedMs.toFixed(1)}`, -10, 10, plane.verticalSpeedMs, 'M/S');
    this.fuelGauge(ctx, cx + 250, cy, 42, plane);
    // Throttle bar on the right edge.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(w - 26, y0 + 16, 10, panelH - 32);
    ctx.fillStyle = AMBER;
    const th = panelH - 32;
    ctx.fillRect(w - 26, y0 + 16 + th * (1 - plane.throttle), 10, th * plane.throttle);
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THR', w - 21, y0 + 10);
    ctx.restore();
    void course;
    void state;
  }

  dial(ctx, x, y, r, label, value, min, max, current, unit) {
    ctx.save();
    ctx.translate(x, y);
    // Lit face.
    const face = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
    face.addColorStop(0, '#3a2c1c');
    face.addColorStop(1, '#171008');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Tick marks.
    ctx.strokeStyle = 'rgba(255, 243, 196, 0.8)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.lineTo(Math.cos(a) * (r - 11), Math.sin(a) * (r - 11));
      ctx.stroke();
    }
    // Needle.
    const t = Math.max(0, Math.min(1, (current - min) / (max - min)));
    const a = Math.PI * 0.75 + t * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    // Labels.
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, -r - 8);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(value, 0, r * 0.45);
    ctx.fillStyle = 'rgba(255, 243, 196, 0.7)';
    ctx.font = '10px Arial, sans-serif';
    ctx.fillText(unit, 0, r * 0.45 + 13);
    ctx.restore();
  }

  attitude(ctx, x, y, r, plane) {
    ctx.save();
    ctx.translate(x, y);
    const face = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
    face.addColorStop(0, '#2b3a6e');
    face.addColorStop(0.55, '#e07b39');
    face.addColorStop(1, '#5d4a2a');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    // The horizon tilts with the bank and slides with the pitch.
    ctx.rotate((-plane.roll * Math.PI) / 180);
    ctx.translate(0, plane.pitch * 1.6);
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(-r, 0, r * 2, r);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-r, -1.5, r * 2, 3);
    ctx.restore();
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    // Fixed aircraft symbol.
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-16, -2, 12, 4);
    ctx.fillRect(4, -2, 12, 4);
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', 0, -r - 8);
    ctx.restore();
  }

  fuelGauge(ctx, x, y, r, plane) {
    ctx.save();
    ctx.translate(x, y);
    const face = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
    face.addColorStop(0, '#3a2c1c');
    face.addColorStop(1, '#171008');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const t = plane.fuel / 100;
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    ctx.strokeStyle = t > 0.25 ? GREEN : RED;
    ctx.lineWidth = 6;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, r - 9, a0, a0 + (a1 - a0) * t);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', 0, -r - 8);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(`${Math.round(plane.fuel)}%`, 0, r * 0.3);
    ctx.restore();
  }

  drawTargetArrow(ctx, w, h, plane, course) {
    const ring = course.currentRing();
    if (!ring) return;
    const p = plane.worldPosition();
    const dx = ring.x - p.x, dy = ring.y - p.y, dz = ring.z - p.z;
    const dist = Math.hypot(dx, dy, dz);
    // Bearing to the gate relative to the nose.
    const bearing = (Math.atan2(dx, dz) * 180) / Math.PI;
    let rel = ((bearing - plane.heading + 540) % 360) - 180;
    const cx = w / 2, cy = h * 0.42;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rel * Math.PI) / 180);
    ctx.fillStyle = '#ffd75e';
    ctx.shadowColor = '#ffd75e';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(12, -8);
    ctx.lineTo(4, -8);
    ctx.lineTo(4, 10);
    ctx.lineTo(-4, 10);
    ctx.lineTo(-4, -8);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    const label = `GATE ${course.nextIndex + 1} — ${Math.round(dist)} m`;
    ctx.font = 'bold 15px Arial, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(20, 14, 10, 0.55)';
    ctx.fillRect(cx - tw / 2 - 10, cy + 64, tw + 20, 24);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(label, cx, cy + 81);
    ctx.restore();
  }

  drawTitle(ctx, w, h, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.42)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.shadowColor = '#ff9a3c';
    ctx.shadowBlur = 24;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('Golden Hour Flight', w / 2, h * 0.3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9c9';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Fly the valley at sunset — five golden gates, then land before the fuel runs out.', w / 2, h * 0.3 + 44);
    ctx.font = '17px Arial, sans-serif';
    ctx.fillStyle = '#fff8e6';
    const lines = [
      'Mouse: steer  ·  Arrow keys / A D: bank  ·  W / S or ↑ / ↓: pitch',
      'R / F: throttle up / down  ·  G: landing gear  ·  P: pause  ·  M: mute',
      '',
      'Click or press Enter to fly.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.52 + i * 28));
    if (state.bestScore > 0) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText(`Best score so far: ${Math.round(state.bestScore)}`, w / 2, h * 0.52 + lines.length * 28 + 12);
    }
    ctx.restore();
  }

  drawEndCard(ctx, w, h, state, landed) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = landed ? '#7ee081' : '#ff6b5e';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(landed ? 'Wheels down — welcome home.' : 'Down in the valley.', w / 2, h * 0.34);
    ctx.fillStyle = '#fff8e6';
    ctx.font = '20px Arial, sans-serif';
    const lines = landed
      ? [
          `Gates cleared: ${state.course.ringsPassed} / ${state.course.rings.length}`,
          `Landing quality: ${Math.round(state.landingQuality * 100)}%`,
          `Score: ${Math.round(state.course.score)}`,
        ]
      : [
          state.crashReason || 'The aircraft came down short of the runway.',
          `Gates cleared: ${state.course.ringsPassed} / ${state.course.rings.length}`,
          `Score: ${Math.round(state.course.score)}`,
        ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.44 + i * 32));
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('Press R or click to fly again.', w / 2, h * 0.44 + lines.length * 32 + 24);
    ctx.restore();
  }

  drawPaused(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.5)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Paused', w / 2, h * 0.42);
    ctx.font = '17px Arial, sans-serif';
    ctx.fillText('Press P to keep flying.', w / 2, h * 0.42 + 40);
    ctx.restore();
  }
}
