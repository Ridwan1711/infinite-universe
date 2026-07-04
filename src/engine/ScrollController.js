import Lenis from 'lenis';
import EventEmitter from '../core/EventEmitter.js';
import { clamp } from '../utils/math.js';

/**
 * ScrollController — turns physical scrolling into a single normalized
 * `progress` value in [0, 1] that the whole journey reads from.
 *
 * We use Lenis for inertial, momentum-based smoothing so the camera glides
 * rather than snapping to the raw wheel delta — essential for the "gliding
 * through space" feel. Lenis is driven manually from our central Time loop
 * (see update()) so there is still only one rAF in the app.
 *
 * Emits:
 *   'scroll' (progress:number, velocity:number)
 *
 * Respects prefers-reduced-motion by disabling smoothing (native scroll),
 * which also lets assistive tech and keyboard paging behave normally.
 */
export default class ScrollController extends EventEmitter {
  constructor(experience) {
    super();
    this.experience = experience;

    this.progress = 0; // eased 0..1
    this.rawProgress = 0; // instantaneous 0..1
    this.velocity = 0; // signed, normalized-ish

    this.lenis = new Lenis({
      lerp: experience.reducedMotion ? 1 : 0.09,
      wheelMultiplier: 1.0,
      smoothWheel: !experience.reducedMotion,
      syncTouch: true,
      touchInertiaMultiplier: 18,
      infinite: false,
    });

    this.lenis.on('scroll', (e) => {
      this.rawProgress = clamp(e.progress || 0, 0, 1);
      this.velocity = e.velocity || 0;
      this.emit('scroll', this.rawProgress, this.velocity);
    });
  }

  /** Called every frame from Time. `elapsed` is in seconds. */
  update(elapsed) {
    // Lenis expects milliseconds.
    this.lenis.raf(elapsed * 1000);
    // A second, gentler easing pass on top of Lenis gives the camera a touch of
    // additional weight/inertia without feeling laggy.
    this.progress += (this.rawProgress - this.progress) * 0.12;
  }

  /** Programmatically fly to a normalized position (used by the chapter menu). */
  scrollTo(progress, { immediate = false } = {}) {
    const limit = this.lenis.limit;
    this.lenis.scrollTo(clamp(progress, 0, 1) * limit, {
      immediate,
      duration: immediate ? 0 : 2.4,
    });
  }

  destroy() {
    this.lenis.destroy();
    super.destroy();
  }
}
