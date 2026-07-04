import { PerspectiveCamera } from 'three';

/**
 * Camera — thin owner of the single PerspectiveCamera.
 *
 * Positioning/aiming is the job of the CameraRig + Director (engine layer). We
 * deliberately keep transform logic out of here so there is exactly one place
 * (the Director) that decides where the eye is at any scroll position. This
 * class only guarantees the projection stays correct across resizes.
 *
 * A relatively narrow default FOV (48°) gives the render a longer, more
 * "cinematic anamorphic" feel than the game-default 75°.
 */
export default class Camera {
  constructor(experience) {
    this.experience = experience;
    this.sizes = experience.sizes;
    this.scene = experience.scene;

    this.baseFov = 48;

    this.instance = new PerspectiveCamera(
      this.baseFov,
      this.sizes.aspect,
      0.1,
      6000,
    );
    this.instance.position.set(0, 0, 8);
    this.scene.add(this.instance);
  }

  /** Momentary field-of-view override (used for warp/dive punches). */
  setFov(fov) {
    if (this.instance.fov === fov) return;
    this.instance.fov = fov;
    this.instance.updateProjectionMatrix();
  }

  resize() {
    this.instance.aspect = this.sizes.aspect;
    // On tall/portrait viewports widen the FOV a touch so subjects stay framed.
    const portraitBoost = this.sizes.portrait ? 8 : 0;
    this.instance.fov = this.baseFov + portraitBoost;
    this.instance.updateProjectionMatrix();
  }

  destroy() {
    this.scene.remove(this.instance);
  }
}
