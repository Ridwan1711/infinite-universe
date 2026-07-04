import EventEmitter from '../core/EventEmitter.js';
import { clamp, damp } from '../utils/math.js';

/**
 * PointerController — normalized pointer + device-tilt input for parallax.
 *
 * Produces a smoothed vector in roughly [-1, 1] on each axis:
 *   - desktop: mouse position relative to screen centre,
 *   - touch/mobile: device orientation (gyro) when available, else touch drag.
 *
 * The smoothed value (`x`, `y`) is what the CameraRig and several chapters read
 * to add subtle, physical-feeling depth parallax. Raw values are eased with
 * frame-rate-independent damping so the world "follows" the cursor with weight.
 */
export default class PointerController extends EventEmitter {
  constructor(experience) {
    super();
    this.experience = experience;

    this.targetX = 0;
    this.targetY = 0;
    this.x = 0; // smoothed
    this.y = 0;

    this.enabled = true;
    this.responsiveness = experience.reducedMotion ? 12 : 3.5;

    this._onMouseMove = this._onMouseMove.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onOrientation = this._onOrientation.bind(this);

    window.addEventListener('mousemove', this._onMouseMove, { passive: true });
    window.addEventListener('touchmove', this._onTouchMove, { passive: true });
    window.addEventListener('deviceorientation', this._onOrientation, { passive: true });
  }

  _onMouseMove(e) {
    this.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    this.targetY = (e.clientY / window.innerHeight) * 2 - 1;
  }

  _onTouchMove(e) {
    const t = e.touches[0];
    if (!t) return;
    this.targetX = (t.clientX / window.innerWidth) * 2 - 1;
    this.targetY = (t.clientY / window.innerHeight) * 2 - 1;
  }

  _onOrientation(e) {
    // gamma: left/right [-90,90], beta: front/back [-180,180]
    if (e.gamma == null || e.beta == null) return;
    this.targetX = clamp(e.gamma / 35, -1, 1);
    this.targetY = clamp((e.beta - 45) / 35, -1, 1);
  }

  update(delta) {
    if (!this.enabled) return;
    this.x = damp(this.x, this.targetX, this.responsiveness, delta);
    this.y = damp(this.y, this.targetY, this.responsiveness, delta);
  }

  destroy() {
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('touchmove', this._onTouchMove);
    window.removeEventListener('deviceorientation', this._onOrientation);
    super.destroy();
  }
}
