import {
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  AdditiveBlending,
  Mesh,
  SphereGeometry,
  MeshBasicMaterial,
  Color,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, gaussian, smoothstep } from '../../utils/math.js';

/**
 * Chapter 12 — Beyond.
 *
 * The journey ends where measurement does. A vast, faint field of distant
 * galaxies drifts in the deep, each a soft coloured smudge. Ahead, a luminous
 * singularity swells as the traveller drifts toward it, until — with exposure
 * pushed wide — it blooms into a serene whiteout. The last frame is not a wall
 * of information but a held breath of light.
 */

const COUNT = 3200;

const vertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  varying vec3 vColor;
  varying float vSeed;
  void main() {
    vColor = aColor;
    vSeed = aSeed;
    vec3 p = position;
    // Barely-perceptible drift so even the deep field is never static.
    p.x += sin(uTime * 0.05 + aSeed * 20.0) * 2.0;
    p.y += cos(uTime * 0.04 + aSeed * 15.0) * 2.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * uPixelRatio * (300.0 / max(0.001, -mv.z));
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float smudge = smoothstep(0.5, 0.0, d);
    float halo = smoothstep(0.5, 0.1, d) * 0.4;
    gl_FragColor = vec4(vColor * (0.6 + vSeed * 0.4), (smudge + halo) * 0.7);
  }
`;

export default class BeyondChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 0, 150], [0, 0, -40], { fov: 54 }),
      this.keyframe(0.5, [0, 5, 40], [0, 0, -60], { fov: 50 }),
      this.keyframe(1.0, [0, 0, -30], [0, 0, -120], { fov: 46 }),
    ];
  }

  build() {
    const rand = seededRandom(2718);
    const positions = new Float32Array(COUNT * 3);
    const colors = new Float32Array(COUNT * 3);
    const sizes = new Float32Array(COUNT);
    const seeds = new Float32Array(COUNT);

    const palette = [
      new Color(HEX.starBlue),
      new Color(HEX.nebulaPink),
      new Color(HEX.solar),
      new Color(HEX.nebulaTeal),
      new Color(HEX.beyondWhite),
    ];

    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = gaussian(rand) * 140;
      positions[i * 3 + 1] = gaussian(rand) * 100;
      positions[i * 3 + 2] = -20 - rand() * 260;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      sizes[i] = 1.0 + Math.pow(rand(), 2) * 5.0;
      seeds[i] = rand();
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new Float32BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
    geo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 2.2 },
        uPixelRatio: { value: this.experience.sizes.pixelRatio },
      },
    });
    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // The singularity of light we drift into.
    this.lightMat = new MeshBasicMaterial({
      color: new Color(HEX.beyondWhite),
      transparent: true,
      opacity: 0.0,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.light = new Mesh(new SphereGeometry(1, 48, 48), this.lightMat);
    this.light.position.set(0, 0, -95);
    this.group.add(this.light);
  }

  update({ elapsed, local, camera }) {
    this.material.uniforms.uTime.value = elapsed;

    // The light grows and brightens, blooming into a whiteout near the end.
    const grow = smoothstep(0.1, 1.0, local);
    this.light.scale.setScalar(2 + grow * 42);
    this.lightMat.opacity = smoothstep(0.2, 1.0, local);
    this.light.quaternion.copy(camera.quaternion);
  }
}
