// Golden Hour Flight — the ring course and the mission.
// Five glowing gates lead out along the valley; the sixth turns the flight
// home to the runway. Passing a gate scores and starts the clock on the next.

import { WORLD, SCORE } from './config.js';
import { groundHeight } from './terrain.js';

export class RingCourse {
  constructor() {
    this.reset();
  }

  reset() {
    this.rings = WORLD.rings.map((r, i) => ({
      ...r,
      y: groundHeight(r.x, r.z) + r.alt,
      passed: false,
      index: i,
    }));
    this.nextIndex = 0;
    this.score = 0;
    this.ringsPassed = 0;
    this.startedAt = null;
    this.ringTimes = [];
    this.message = '';
    this.messageUntil = 0;
  }

  start(clock) {
    this.startedAt = clock;
    this.ringTimes = [];
  }

  currentRing() {
    return this.nextIndex < this.rings.length ? this.rings[this.nextIndex] : null;
  }

  get done() {
    return this.nextIndex >= this.rings.length;
  }

  // Distance from the plane to the next gate, in metres.
  distanceToNext(plane) {
    const ring = this.currentRing();
    if (!ring) return 0;
    const p = plane.worldPosition();
    return Math.hypot(ring.x - p.x, ring.y - p.y, ring.z - p.z);
  }

  // Check whether the plane flew through the next gate. Returns the points
  // earned, or 0. A gate counts when the plane passes within its radius.
  update(plane, clock) {
    const ring = this.currentRing();
    if (!ring) return 0;
    const p = plane.worldPosition();
    const d = Math.hypot(ring.x - p.x, ring.y - p.y, ring.z - p.z);
    if (d < WORLD.ringRadius) {
      ring.passed = true;
      this.nextIndex++;
      this.ringsPassed++;
      const elapsed = this.startedAt === null ? 0 : clock - this.startedAt;
      this.ringTimes.push(elapsed);
      const timeBonus = Math.max(0, Math.round(120 - elapsed * 0.4)) * SCORE.ringTimeBonusPerSec / 25;
      const points = SCORE.ring + Math.round(timeBonus);
      this.score += points;
      this.message = this.done
        ? 'All gates clear — land on the runway!'
        : `Gate ${this.ringsPassed} clear! +${points}`;
      this.messageUntil = clock + 3;
      return points;
    }
    return 0;
  }

  landingBonus(quality) {
    const points = Math.round(SCORE.landingBase + quality * SCORE.landingSmoothBonus);
    this.score += points;
    return points;
  }
}
