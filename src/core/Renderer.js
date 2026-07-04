import { WebGLRenderer, ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { damp } from '../utils/math.js';

/**
 * Renderer — owns the single WebGLRenderer and its colour/tone pipeline.
 *
 * It does NOT call `.render()` itself; the post-processing composer (PostFX)
 * drives the actual draw so that bloom, grain and colour grading are always
 * applied. Renderer's job is configuration, resizing, and smoothly animating
 * global exposure as the Director moves between chapters (a key cinematic tool:
 * we crush the exposure at the Big Bang and blow it out at the black hole).
 */
export default class Renderer {
  constructor(experience) {
    this.experience = experience;
    this.canvas = experience.canvas;
    this.sizes = experience.sizes;

    this.targetExposure = 1.0;

    this.instance = new WebGLRenderer({
      canvas: this.canvas,
      antialias: this.sizes.pixelRatio < 2, // MSAA only when not already super-sampling
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });

    this.instance.setClearColor(0x02030a, 1);
    this.instance.outputColorSpace = SRGBColorSpace;
    this.instance.toneMapping = ACESFilmicToneMapping;
    this.instance.toneMappingExposure = this.targetExposure;

    this.resize();
  }

  /** Request a new exposure; the value is eased toward it every frame. */
  setExposure(value) {
    this.targetExposure = value;
  }

  resize() {
    this.instance.setSize(this.sizes.width, this.sizes.height);
    this.instance.setPixelRatio(this.sizes.pixelRatio);
  }

  update(delta) {
    // Smoothly chase the target exposure so chapter transitions feel like a
    // camera iris adjusting, never a hard cut.
    this.instance.toneMappingExposure = damp(
      this.instance.toneMappingExposure,
      this.targetExposure,
      2.2,
      delta,
    );
  }

  destroy() {
    this.instance.dispose();
    this.instance.forceContextLoss?.();
  }
}
