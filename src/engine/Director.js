import { FogExp2, Color } from 'three';
import ScrollController from './ScrollController.js';
import PointerController from './PointerController.js';
import CameraRig from './CameraRig.js';
import { CHAPTERS } from '../world/chapters/index.js';
import { ATMOSPHERE } from '../utils/palette.js';
import { clamp, invLerp, smootherstep, damp } from '../utils/math.js';

/**
 * Director — the conductor. It owns the scroll/pointer inputs and the camera
 * rig, and every frame it:
 *   1. reads the smoothed global scroll progress,
 *   2. cross-fades the *atmosphere* (fog colour + density, exposure, bloom)
 *      between the current and next act,
 *   3. flies the camera along the merged keyframe spline (+ parallax/shake),
 *   4. tells the World which chapters to update,
 *   5. exposes a small event surface (onChapterChange) the UI listens to.
 *
 * This is the only module that turns "how far has the user scrolled" into
 * "what does the universe look like right now".
 */
export default class Director {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.world = experience.world;

    this.scroll = new ScrollController(experience);
    this.pointer = new PointerController(experience);
    this.rig = new CameraRig(experience);
    this.rig.setKeyframes(this.world.collectKeyframes());

    // Atmospheric fog — a single instance whose colour/density we animate.
    this.fog = new FogExp2(0x02030a, ATMOSPHERE.genesis.density);
    this.scene.fog = this.fog;

    // Live, smoothed atmosphere state (chased toward the blended target).
    this._fogColor = new Color(ATMOSPHERE.genesis.fog);
    this._targetFog = new Color();
    this.exposure = ATMOSPHERE.genesis.exposure;
    this.density = ATMOSPHERE.genesis.density;
    this.bloom = ATMOSPHERE.genesis.bloom;

    this.global = 0;
    this.activeIndex = -1;

    /** @type {(index:number, chapter:object)=>void} */
    this.onChapterChange = null;
  }

  /** Which chapter contains (or is nearest below) a given progress. */
  _chapterAt(p) {
    for (let i = CHAPTERS.length - 1; i >= 0; i--) {
      if (p >= CHAPTERS[i].start) return i;
    }
    return 0;
  }

  /** Blend the atmosphere between the act we're in and the next one. */
  _updateAtmosphere(delta) {
    const p = this.global;
    const i = this._chapterAt(p);
    const cur = ATMOSPHERE[CHAPTERS[i].atmo];
    const nextIdx = Math.min(CHAPTERS.length - 1, i + 1);
    const next = ATMOSPHERE[CHAPTERS[nextIdx].atmo];

    // Blend across the last 35% of the current act into the next.
    const cur0 = CHAPTERS[i].start;
    const cur1 = CHAPTERS[i].end;
    const blend = smootherstep(0.65, 1.0, invLerp(cur0, cur1, p));

    this._targetFog.copy(new Color(cur.fog)).lerp(new Color(next.fog), blend);
    const targetExposure = cur.exposure + (next.exposure - cur.exposure) * blend;
    const targetDensity = cur.density + (next.density - cur.density) * blend;
    const targetBloom = cur.bloom + (next.bloom - cur.bloom) * blend;

    // Ease everything so nothing pops.
    this._fogColor.lerp(this._targetFog, 1 - Math.exp(-3.0 * delta));
    this.fog.color.copy(this._fogColor);
    this.density = damp(this.density, targetDensity, 3.0, delta);
    this.fog.density = this.density;
    this.exposure = damp(this.exposure, targetExposure, 3.0, delta);
    this.bloom = damp(this.bloom, targetBloom, 3.0, delta);

    this.experience.renderer.setExposure(this.exposure);
    if (this.experience.postFX) this.experience.postFX.setBloomStrength(this.bloom);

    // Notify listeners (UI) when the primary act changes.
    if (i !== this.activeIndex) {
      this.activeIndex = i;
      this.onChapterChange?.(i, CHAPTERS[i]);
    }
  }

  update(delta, elapsed) {
    this.scroll.update(elapsed);
    this.pointer.update(delta);

    this.global = clamp(this.scroll.progress, 0, 1);

    this._updateAtmosphere(delta);

    // Fly the camera.
    this.rig.sample(this.global);
    this.rig.applyToCamera(
      this.experience.camera.instance,
      this.pointer,
      elapsed,
      delta,
    );

    // Update the active chapters.
    this.world.update({
      global: this.global,
      delta,
      elapsed,
      time: this.experience.time,
      camera: this.experience.camera.instance,
      pointer: this.pointer,
    });
  }

  /** Convenience for chapters/events to jolt the camera. */
  addShake(amount) {
    this.rig.addShake(amount);
  }

  destroy() {
    this.scroll.destroy();
    this.pointer.destroy();
    this.scene.fog = null;
  }
}
