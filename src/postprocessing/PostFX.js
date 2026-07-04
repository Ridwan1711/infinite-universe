import { Vector2 } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { damp } from '../utils/math.js';

/**
 * PostFX — the final-image "film lab".
 *
 * Pipeline:
 *   RenderPass  → scene, linear HDR
 *   UnrealBloom → the glow that makes stars/plasma feel like light, not colour
 *   OutputPass  → ACES tone-map + sRGB (display-referred from here on)
 *   CompositePass → chromatic aberration + vignette + animated film grain,
 *                   applied in display space where they read most naturally,
 *                   and rendered to screen.
 *
 * Grain + aberration are what separate this from a "clean" WebGL demo: they add
 * the subtle imperfection of a real anamorphic lens and film stock. All three
 * are dialled back (and the grain frozen) under prefers-reduced-motion.
 */

const CompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new Vector2(1, 1) },
    uGrain: { value: 0.06 },
    uVignette: { value: 1.1 },
    uAberration: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uAberration;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;
      vec2 center = uv - 0.5;
      float dist = dot(center, center);

      // Chromatic aberration — radial channel separation, stronger at edges.
      vec2 dir = center * (0.0016 * uAberration) * (0.35 + dist * 3.0);
      float r = texture2D(tDiffuse, uv + dir).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - dir).b;
      vec3 col = vec3(r, g, b);

      // Vignette — gentle darkening of the corners for focus.
      float vig = smoothstep(0.9, 0.2, dist * uVignette);
      col *= mix(0.62, 1.0, vig);

      // Film grain — animated luminance noise.
      float n = hash(uv * uResolution + uTime * 60.0);
      col += (n - 0.5) * uGrain;

      // A whisper of filmic contrast + subtle blue-shadow / warm-highlight grade.
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);
      col.rgb *= vec3(1.0, 1.005, 1.02);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export default class PostFX {
  constructor(experience) {
    this.experience = experience;
    this.sizes = experience.sizes;
    this.reducedMotion = experience.reducedMotion;

    const renderer = experience.renderer.instance;
    const scene = experience.scene;
    const camera = experience.camera.instance;

    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(this.sizes.pixelRatio);
    this.composer.setSize(this.sizes.width, this.sizes.height);

    this.renderPass = new RenderPass(scene, camera);

    this.bloomPass = new UnrealBloomPass(
      new Vector2(this.sizes.width, this.sizes.height),
      1.2, // strength (driven per-chapter by the Director)
      0.7, // radius
      0.72, // threshold — only genuinely bright pixels bloom
    );
    this.targetBloom = 1.2;

    this.outputPass = new OutputPass();

    this.compositePass = new ShaderPass(CompositeShader);
    this.compositePass.uniforms.uResolution.value.set(
      this.sizes.width * this.sizes.pixelRatio,
      this.sizes.height * this.sizes.pixelRatio,
    );
    if (this.reducedMotion) {
      this.compositePass.uniforms.uGrain.value = 0.02;
      this.compositePass.uniforms.uAberration.value = 0.4;
    }

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.compositePass);
  }

  setBloomStrength(value) {
    this.targetBloom = value;
  }

  resize() {
    this.composer.setPixelRatio(this.sizes.pixelRatio);
    this.composer.setSize(this.sizes.width, this.sizes.height);
    this.bloomPass.setSize(this.sizes.width, this.sizes.height);
    this.compositePass.uniforms.uResolution.value.set(
      this.sizes.width * this.sizes.pixelRatio,
      this.sizes.height * this.sizes.pixelRatio,
    );
  }

  update(delta, elapsed) {
    this.bloomPass.strength = damp(this.bloomPass.strength, this.targetBloom, 2.5, delta);
    if (!this.reducedMotion) this.compositePass.uniforms.uTime.value = elapsed;
    this.composer.render(delta);
  }

  dispose() {
    this.composer.dispose();
  }
}
