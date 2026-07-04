import { Vector3 } from 'three';
import { clamp, smootherstep } from '../utils/math.js';

/**
 * CameraRig — evaluates the global camera flight-path and drives the camera.
 *
 * The Director hands it a flat, sorted list of keyframes (each chapter's
 * contributions merged into one). The rig treats the whole journey as a single
 * Catmull-Rom spline through the keyframe *positions* and *look targets*, so the
 * flight is C1-continuous end to end — the camera never stutters at a chapter
 * boundary because there is no boundary, only one long curve.
 *
 * On top of the spline it layers three physical effects, each art-directable:
 *   - pointer parallax  (the world subtly follows the cursor/tilt)
 *   - idle sway         (a slow handheld drift so nothing is ever locked-still)
 *   - impact shake      (Director/chapters call addShake() at supernova, warp…)
 *
 * All of these are suppressed under prefers-reduced-motion except pointer
 * parallax at a much gentler amplitude.
 */
export default class CameraRig {
  constructor(experience) {
    this.experience = experience;
    this.reducedMotion = experience.reducedMotion;

    /** @type {Array<{at:number,pos:Vector3,target:Vector3,fov:number,roll:number}>} */
    this.keyframes = [];

    // Output state, reused each frame (no per-frame allocation).
    this.position = new Vector3();
    this.target = new Vector3();
    this.fov = 48;
    this.roll = 0;

    // Impact shake, decays exponentially.
    this.shake = 0;
    this.shakeDecay = 2.6;

    // Amplitudes (tuned; scaled down for reduced motion).
    this.parallaxPos = this.reducedMotion ? 0.6 : 2.4;
    this.parallaxTarget = this.reducedMotion ? 0.4 : 3.2;
    this.swayAmp = this.reducedMotion ? 0 : 0.7;

    // Scratch vectors.
    this._p = new Vector3();
    this._t = new Vector3();
    this._offset = new Vector3();
    this._lookTarget = new Vector3();
  }

  setKeyframes(keyframes) {
    this.keyframes = [...keyframes].sort((a, b) => a.at - b.at);
  }

  /** Add an impact shake (0..1-ish). Larger values = bigger jolt. */
  addShake(amount) {
    if (this.reducedMotion) return;
    this.shake = Math.min(1.2, this.shake + amount);
  }

  /** Catmull-Rom interpolation of one scalar across 4 control points. */
  static _catmull(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  }

  /** Sample the spline at global progress `p` (0..1) into this.position/target. */
  sample(p) {
    const kf = this.keyframes;
    const n = kf.length;
    if (n === 0) return;
    if (n === 1) {
      this.position.copy(kf[0].pos);
      this.target.copy(kf[0].target);
      this.fov = kf[0].fov;
      this.roll = kf[0].roll;
      return;
    }

    const cp = clamp(p, kf[0].at, kf[n - 1].at);

    // Find the segment [i, i+1] containing cp.
    let i = 0;
    while (i < n - 2 && cp > kf[i + 1].at) i++;

    const k1 = kf[i];
    const k2 = kf[i + 1];
    const k0 = kf[Math.max(0, i - 1)];
    const k3 = kf[Math.min(n - 1, i + 2)];

    const span = k2.at - k1.at || 1e-5;
    const t = clamp((cp - k1.at) / span, 0, 1);

    // Position + target: smooth curve through control points.
    this.position.set(
      CameraRig._catmull(k0.pos.x, k1.pos.x, k2.pos.x, k3.pos.x, t),
      CameraRig._catmull(k0.pos.y, k1.pos.y, k2.pos.y, k3.pos.y, t),
      CameraRig._catmull(k0.pos.z, k1.pos.z, k2.pos.z, k3.pos.z, t),
    );
    this.target.set(
      CameraRig._catmull(k0.target.x, k1.target.x, k2.target.x, k3.target.x, t),
      CameraRig._catmull(k0.target.y, k1.target.y, k2.target.y, k3.target.y, t),
      CameraRig._catmull(k0.target.z, k1.target.z, k2.target.z, k3.target.z, t),
    );

    // fov + roll: eased linear feels more deliberate than curved.
    const te = smootherstep(0, 1, t);
    this.fov = k1.fov + (k2.fov - k1.fov) * te;
    this.roll = k1.roll + (k2.roll - k1.roll) * te;
  }

  /**
   * Apply the sampled state + physical layers to the real camera.
   * @param {import('three').PerspectiveCamera} camera
   * @param {{x:number,y:number}} pointer smoothed pointer in [-1,1]
   * @param {number} elapsed seconds (for sway/shake phase)
   * @param {number} delta seconds
   */
  applyToCamera(camera, pointer, elapsed, delta) {
    this._offset.set(0, 0, 0);

    // Pointer parallax — world-axis approximation (camera looks mostly -Z).
    this._offset.x += pointer.x * this.parallaxPos;
    this._offset.y += -pointer.y * this.parallaxPos;

    // Idle sway — a slow, organic drift so the frame is never dead-still.
    if (this.swayAmp > 0) {
      this._offset.x += (Math.sin(elapsed * 0.13) * 0.6 + Math.sin(elapsed * 0.07) * 0.4) * this.swayAmp;
      this._offset.y += Math.cos(elapsed * 0.11) * 0.5 * this.swayAmp;
    }

    // Impact shake.
    let rollShake = 0;
    if (this.shake > 0.0001) {
      const s = this.shake;
      this._offset.x += (Math.sin(elapsed * 47.0) * 0.6 + Math.sin(elapsed * 13.3) * 0.3) * s;
      this._offset.y += (Math.cos(elapsed * 41.0) * 0.6 + Math.sin(elapsed * 19.7) * 0.3) * s;
      rollShake = Math.sin(elapsed * 33.0) * s * 0.03;
      this.shake *= Math.exp(-this.shakeDecay * delta);
    }

    // Final position = spline + offsets.
    this._p.copy(this.position).add(this._offset);

    // Look target follows pointer more strongly than position → gaze parallax.
    this._lookTarget.copy(this.target);
    this._lookTarget.x += pointer.x * this.parallaxTarget;
    this._lookTarget.y += -pointer.y * this.parallaxTarget;

    camera.position.copy(this._p);
    camera.up.set(0, 1, 0);
    camera.lookAt(this._lookTarget);
    if (this.roll !== 0 || rollShake !== 0) camera.rotateZ(this.roll + rollShake);

    this.experience.camera.setFov(this.fov);
  }
}
