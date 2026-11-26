// Golden Hour Flight — the aircraft and its flight model.
// An arcade model with real bones: lift needs speed, banking turns the nose,
// a stall drops the nose, and the glide is honest when the fuel runs out.

import { PLANE, WORLD } from './config.js';
import { groundHeight } from './terrain.js';

const KTS_TO_MS = 0.514444;
const MS_TO_FT = 3.28084;

export class Plane {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = WORLD.runway.x;
    this.z = 260;
    this.alt = 0; // metres above ground
    this.heading = 0; // degrees, 0 = +Z (north)
    this.pitch = 0;
    this.roll = 0;
    this.speedKts = 0;
    this.throttle = 0;
    this.fuel = PLANE.fuelCapacity;
    this.gearDown = true;
    this.onGround = true;
    this.verticalSpeedMs = 0;
    this.engineRunning = false;
    this.stalled = false;
    this.flaps = false;
  }

  groundAt() {
    return groundHeight(this.x, this.z);
  }

  altitudeFt() {
    return this.alt * MS_TO_FT;
  }

  // One simulation step. Returns events for the game loop to react to.
  update(dt, input, sound) {
    const events = [];
    // Throttle: R/F keys nudge it, the mouse wheel is not needed.
    if (input.throttleUp()) this.throttle = Math.min(1, this.throttle + PLANE.throttleAccel * dt);
    if (input.throttleDown()) this.throttle = Math.max(0, this.throttle - PLANE.throttleAccel * dt);
    if (!this.engineRunning && this.throttle > 0.05) this.engineRunning = true;

    // Fuel burn: full throttle burns fastest, idle sips.
    if (this.engineRunning && this.fuel > 0) {
      const burn = PLANE.fuelBurnPerSec * (0.25 + this.throttle * 0.75) * dt;
      this.fuel = Math.max(0, this.fuel - burn);
      if (this.fuel === 0) {
        this.engineRunning = false;
        events.push('fuel-empty');
      }
    }

    // Bank and pitch follow the stick, easing toward the commanded values.
    const targetRoll = input.bankInput() * 48;
    const targetPitch = input.pitchInput() * 14;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 3.2);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 2.6);
    this.roll = Math.max(-60, Math.min(60, this.roll));

    // Speed: throttle pulls toward its target, drag grows with the square of speed.
    // A dead engine still glides: airborne with no power, the aircraft seeks
    // its best-glide speed instead of falling out of the sky.
    const targetSpeed = this.engineRunning
      ? PLANE.maxSpeedKts * (0.36 + 0.64 * this.throttle)
      : this.onGround ? 0 : 60;
    const accel = (targetSpeed - this.speedKts) * 0.22 - this.speedKts * this.speedKts * 0.00045;
    this.speedKts = Math.max(0, this.speedKts + accel * dt);
    if (!this.onGround && this.speedKts < PLANE.stallSpeedKts) {
      if (!this.stalled) events.push('stall');
      this.stalled = true;
    } else {
      this.stalled = false;
    }

    // Turn: banking turns the heading; the rate grows with the bank.
    const turnRate = -Math.sin((this.roll * Math.PI) / 180) * PLANE.turnRateDegS;
    this.heading = (this.heading + turnRate * dt + 360) % 360;

    // Climb and descent: pitch and speed make lift; a stall trades height for speed.
    const speedMs = this.speedKts * KTS_TO_MS;
    let vs = Math.sin((this.pitch * Math.PI) / 180) * speedMs;
    if (this.stalled) vs = -7;
    if (this.onGround) {
      vs = 0;
      if (this.speedKts > PLANE.takeoffSpeedKts && this.pitch > 4) {
        this.onGround = false;
        this.gearDown = false;
        // Lift clear of the ground in this same frame, or the ground-contact
        // check below would read alt 0 with the gear just raised and call
        // the takeoff a landing.
        this.alt = 0.5;
        events.push('takeoff');
      }
    }
    this.verticalSpeedMs = vs;
    this.alt += vs * dt;

    // Move forward along the heading.
    const hRad = (this.heading * Math.PI) / 180;
    this.x += Math.sin(hRad) * speedMs * dt;
    this.z += Math.cos(hRad) * speedMs * dt;

    // Ground contact.
    if (this.alt <= 0) {
      this.alt = 0;
      if (!this.onGround) {
        const onRunway = this.overRunway();
        const soft = vs > -3.2 && this.speedKts < 100;
        if (onRunway && soft) {
          this.onGround = true;
          events.push('landed');
        } else {
          events.push('crashed');
        }
      } else {
        this.onGround = true;
      }
    }

    if (sound) sound.setEngine(this.throttle, this.speedKts, this.engineRunning);
    return events;
  }

  overRunway() {
    const r = WORLD.runway;
    return Math.abs(this.x - r.x) <= r.halfWidth + 3 && this.z >= r.zStart - 40 && this.z <= r.zEnd + 40;
  }

  // Landing quality, 0..1, judged at touchdown: gentle sink, slow speed, centred.
  landingScore() {
    const sink = Math.max(0, 1 + this.verticalSpeedMs / 4);
    const speed = Math.max(0, 1 - Math.max(0, this.speedKts - 70) / 45);
    const centre = Math.max(0, 1 - Math.abs(this.x - WORLD.runway.x) / WORLD.runway.halfWidth);
    return Math.max(0, Math.min(1, sink * 0.5 + speed * 0.25 + centre * 0.25));
  }

  worldPosition() {
    return { x: this.x, y: this.groundAt() + this.alt, z: this.z };
  }
}
