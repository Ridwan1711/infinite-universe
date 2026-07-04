import {
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  AdditiveBlending,
  Color,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, gaussian } from '../../utils/math.js';

/**
 * Chapter 02 — First Light.
 *
 * The camera drifts through a volume of nascent stars. As the traveller passes,
 * more of them *ignite* — each star carries a baked "ignition threshold" and
 * lights up when scroll progress crosses it, so scrolling literally kindles the
 * early universe. Stars twinkle on individual phases and flare with a subtle
 * four-point diffraction spike for that photographed-through-a-lens quality.
 */

const COUNT = 4200;

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  attribute float aIgnite;
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;
  uniform float uSize;
  varying vec3 vColor;
  varying float vBright;
  void main() {
    vColor = aColor;
    float ign = smoothstep(aIgnite - 0.05, aIgnite + 0.16, uProgress);
    float tw = 0.6 + 0.4 * sin(uTime * (1.4 + aSeed * 3.0) + aSeed * 31.0);
    vBright = ign * tw;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * uPixelRatio * (300.0 / max(0.001, -mv.z)) * (0.55 + ign);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vBright;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    float spike =
      max(0.0, 1.0 - abs(c.x) * 15.0) * smoothstep(0.5, 0.0, abs(c.y)) +
      max(0.0, 1.0 - abs(c.y) * 15.0) * smoothstep(0.5, 0.0, abs(c.x));
    float a = (core + spike * 0.32) * vBright;
    gl_FragColor = vec4(vColor * (0.6 + vBright), a);
  }
`;

export default class StarfieldChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 0, 150], [0, 0, -40], { fov: 55 }),
      this.keyframe(0.5, [7, -4, 0], [0, 0, -130], { fov: 58, roll: -0.03 }),
      this.keyframe(1.0, [0, 0, -150], [32, 20, -280], { fov: 56 }),
    ];
  }

  build() {
    const rand = seededRandom(90210);
    const positions = new Float32Array(COUNT * 3);
    const sizes = new Float32Array(COUNT);
    const seeds = new Float32Array(COUNT);
    const colors = new Float32Array(COUNT * 3);
    const ignite = new Float32Array(COUNT);

    const warm = new Color(HEX.starWarm);
    const cool = new Color(HEX.starBlue);
    const blue = new Color(HEX.plasma);
    const tmp = new Color();

    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = gaussian(rand) * 60;
      positions[i * 3 + 1] = gaussian(rand) * 42;
      positions[i * 3 + 2] = (rand() * 2 - 1) * 170;

      sizes[i] = 0.4 + Math.pow(rand(), 3) * 4.0; // a few rare giants
      seeds[i] = rand();
      // Ignition sweeps roughly front-to-back so the field lights up as we fly.
      ignite[i] = Math.min(1, Math.max(0, (positions[i * 3 + 2] + 170) / 340) * 0.85 + rand() * 0.15);

      const t = rand();
      if (t > 0.92) tmp.copy(blue);
      else tmp.copy(cool).lerp(warm, rand() * rand());
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
    geo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));
    geo.setAttribute('aColor', new Float32BufferAttribute(colors, 3));
    geo.setAttribute('aIgnite', new Float32BufferAttribute(ignite, 1));

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uSize: { value: 2.0 },
        uPixelRatio: { value: this.experience.sizes.pixelRatio },
      },
    });

    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  update({ elapsed, local }) {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uProgress.value = local;
  }
}
