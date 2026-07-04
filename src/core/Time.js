import EventEmitter from './EventEmitter.js';

/**
 * Time — the heartbeat of the experience.
 *
 * Owns the single `requestAnimationFrame` loop for the whole app. Every other
 * system listens to its `tick` event. Centralising the loop here means:
 *   - there is exactly one rAF in the entire application,
 *   - `delta` is clamped so a background-tab stall does not teleport the
 *     simulation forward by seconds when the tab regains focus,
 *   - the loop can be paused (e.g. when the canvas is fully offscreen) to save
 *     battery without any subsystem needing to know how.
 *
 * All times are in **seconds** (not ms) because that is the natural unit for
 * shader `uTime` uniforms and for frame-rate-independent damping.
 */
export default class Time extends EventEmitter {
  constructor() {
    super();

    this.start = performance.now() / 1000;
    this.current = this.start;
    this.elapsed = 0; // seconds since start
    this.delta = 1 / 60; // seconds since last frame (seeded to a sane value)
    this.frame = 0;
    this.running = false;

    // Smoothed FPS estimate, handy for adaptive quality and the debug HUD.
    this.fps = 60;

    this._tick = this._tick.bind(this);
    this._rafId = null;
  }

  start_() {
    if (this.running) return;
    this.running = true;
    this.current = performance.now() / 1000;
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this._rafId !== null) cancelAnimationFrame(this._rafId);
    this._rafId = null;
  }

  _tick() {
    if (!this.running) return;

    const now = performance.now() / 1000;
    let delta = now - this.current;

    // Clamp delta to avoid huge jumps after the tab was throttled/backgrounded.
    // 0.1s ceiling == never advance the sim by more than ~6 frames at once.
    if (delta > 0.1) delta = 0.1;
    if (delta <= 0) delta = 1 / 1000;

    this.delta = delta;
    this.current = now;
    this.elapsed = now - this.start;
    this.frame += 1;

    // Exponential moving average of instantaneous FPS.
    const instantFps = 1 / delta;
    this.fps += (instantFps - this.fps) * 0.1;

    this.emit('tick', this.delta, this.elapsed);

    this._rafId = requestAnimationFrame(this._tick);
  }

  destroy() {
    this.stop();
    super.destroy();
  }
}
