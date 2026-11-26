// Golden Hour Flight — the game loop and its states.
// title → flying → landed / crashed, with pause and restart. The ?shot=
// presets put the game straight into a photogenic moment for screenshots.

import { GAME_NAME, SHOTS } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Plane } from './plane.js';
import { RingCourse } from './rings.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

export class Game {
  constructor() {
    this.input = new Input(canvas);
    this.sound = new Sound();
    this.plane = new Plane();
    this.course = new RingCourse();
    this.renderer = new Renderer(canvas);
    this.hud = new Hud();
    this.phase = 'title'; // title | flying | paused | landed | crashed
    this.clock = 0;
    this.bestScore = 0;
    this.landingQuality = 0;
    this.crashReason = '';
    this.frameCount = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  start() {
    this.applyShotPreset();
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ?shot=start|play|ring|land sets up a fixed scene for screenshots; without
  // it the game opens on the title screen over the runway at golden hour.
  applyShotPreset() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (!shot || !SHOTS[shot]) return;
    const preset = SHOTS[shot];
    const p = preset.plane;
    this.plane.x = p.x;
    this.plane.z = p.z;
    this.plane.alt = p.alt;
    this.plane.heading = p.heading;
    this.plane.speedKts = p.speedKts;
    this.plane.throttle = p.throttle;
    this.plane.onGround = p.alt <= 0;
    this.plane.gearDown = preset.gearDown ?? p.alt <= 0;
    this.plane.engineRunning = p.speedKts > 0;
    this.course.nextIndex = preset.ringIndex ?? 0;
    this.course.ringsPassed = preset.ringIndex ?? 0;
    this.course.start(0);
    this.phase = preset.state;
    if (preset.state === 'flying') this.course.startedAt = 0;
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt;
    this.frameCount++;
    this.update(dt);
    this.renderer.render(this);
    this.hud.draw(this.renderer.ctx, canvas.width, canvas.height, this);
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const input = this.input;
    if (input.wasPressed('KeyM')) this.sound.toggleMute();
    if (input.wasPressed('KeyP') && (this.phase === 'flying' || this.phase === 'paused')) {
      this.phase = this.phase === 'flying' ? 'paused' : 'flying';
      this.announce(this.phase === 'paused' ? 'Paused' : 'Flying');
    }
    if (input.wasPressed('KeyG') && this.phase === 'flying') {
      this.plane.gearDown = !this.plane.gearDown;
    }

    if (this.phase === 'title') {
      // Idle drift: the parked aircraft waits on the runway at golden hour.
      this.plane.roll *= 0.9;
      this.plane.pitch *= 0.9;
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('MouseClick')) {
        this.beginFlight();
      }
      return;
    }

    if (this.phase === 'paused') return;

    if (this.phase === 'landed' || this.phase === 'crashed') {
      if (input.wasPressed('KeyR') || input.wasPressed('MouseClick') || input.wasPressed('Enter')) {
        this.resetToTitle();
      }
      return;
    }

    // Flying.
    const events = this.plane.update(dt, input, this.sound);
    for (const e of events) this.handleEvent(e);
    const gained = this.course.update(this.plane, this.clock);
    if (gained > 0) this.sound.chime();
    if (this.course.message && this.clock < this.course.messageUntil) {
      this.announce(this.course.message);
    }
    // Out of fuel over rough ground is a glide to wherever it ends.
    if (this.plane.fuel <= 0 && this.plane.alt <= 0 && !this.plane.onGround) {
      this.crash('Out of fuel — the valley floor is not a runway.');
    }
  }

  beginFlight() {
    this.sound.ensure();
    this.plane.reset();
    this.plane.throttle = 0.55;
    this.course.reset();
    this.course.start(this.clock);
    this.phase = 'flying';
    this.announce('Flying. Gate 1 is ahead — throttle up and lift off.');
  }

  resetToTitle() {
    this.plane.reset();
    this.course.reset();
    this.phase = 'title';
    this.landingQuality = 0;
    this.crashReason = '';
  }

  handleEvent(e) {
    if (e === 'takeoff') {
      this.announce('Airborne. Gate 1 is ahead.');
    } else if (e === 'stall') {
      this.sound.warning();
      this.announce('Stall warning — nose down, add power.');
    } else if (e === 'fuel-empty') {
      this.announce('Fuel empty — glide to the runway if you can.');
    } else if (e === 'landed') {
      this.landingQuality = this.plane.landingScore();
      const bonus = this.course.landingBonus(this.landingQuality);
      this.sound.thud();
      this.phase = 'landed';
      this.bestScore = Math.max(this.bestScore, this.course.score);
      this.announce(`Landed. Landing bonus +${bonus}. Score ${Math.round(this.course.score)}.`);
    } else if (e === 'crashed') {
      this.crash(this.crashReasonFor());
    }
  }

  crashReasonFor() {
    const p = this.plane;
    if (p.fuel <= 0) return 'Out of fuel — the glide ended in the valley.';
    if (!p.overRunway() && p.alt <= 0) return 'The aircraft came down in the valley, short of the runway.';
    if (p.verticalSpeedMs < -3.2) return 'A hard touchdown — the landing gear gave way.';
    if (p.speedKts > 100) return 'Too fast for the runway — the aircraft ran off the end.';
    return 'The aircraft came down short of the runway.';
  }

  crash(reason) {
    this.crashReason = reason;
    this.sound.thud();
    this.phase = 'crashed';
    this.bestScore = Math.max(this.bestScore, this.course.score);
    this.announce(reason);
  }

  announce(text) {
    if (statusEl) statusEl.textContent = `${GAME_NAME}: ${text}`;
  }
}

const game = new Game();
game.start();
// Exposed for debugging and automated play-tests; the game itself never reads it.
window.__goldenHourFlight = game;
