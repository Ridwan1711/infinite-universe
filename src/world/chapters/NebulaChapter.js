import {
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  AdditiveBlending,
  Color,
  IcosahedronGeometry,
  MeshBasicMaterial,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, lerp } from '../../utils/math.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 03 — The Nebula.
 *
 * A true volumetric raymarch would be gorgeous but costly on integrated GPUs.
 * Instead we fake convincing volume with a stack of camera-facing billboards,
 * each running a domain-warped fbm cloud shader at a different seed/scale/depth.
 * Because the camera physically flies *through* the stack, the layers separate
 * in parallax and read as a genuine three-dimensional cloud — the classic
 * "sprite-cloud" trick, art-directed to look like Hubble's Pillars of Creation.
 *
 * Two protostars burn inside, giving the cloud a light source and a focal point.
 */

const LAYERS = 6;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSeed;
  uniform float uScale;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  ${snoise}
  ${fbm}

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p);

    // Lean domain warp — a few fbm evaluations instead of the full fbmWarp,
    // which matters because up to six of these layers overdraw the screen at
    // once when the camera is inside the cloud.
    vec3 sp = vec3(p * uScale, uSeed);
    float t = uTime * 0.03;
    vec3 warp = vec3(
      fbm(sp + vec3(0.0, 0.0, t), 3, 2.0, 0.5),
      fbm(sp + vec3(3.1, 1.7, t), 3, 2.0, 0.5),
      0.0
    );
    float n = fbm(sp + 2.6 * warp, 4, 2.0, 0.5);

    float density = smoothstep(-0.15, 0.65, n);

    vec3 col = mix(uColorA, uColorB, clamp(warp.x * 0.5 + 0.5, 0.0, 1.0));
    col = mix(col, uColorC, clamp(warp.y * 0.5 + 0.5, 0.0, 1.0) * 0.6);
    // Bright ionised filaments where the density folds sharply.
    col += pow(density, 3.0) * 0.7;

    // Soft-edge the billboard so neighbouring layers blend seamlessly.
    float edge = smoothstep(0.5, 0.08, r);
    float a = density * edge * uOpacity;

    gl_FragColor = vec4(col * density, a);
  }
`;

const PALETTES = [
  [HEX.nebulaMagenta, HEX.nebulaViolet, HEX.nebulaTeal],
  [HEX.nebulaPink, HEX.nebulaMagenta, HEX.plasma],
  [HEX.nebulaViolet, HEX.nebulaTeal, HEX.nebulaPink],
];

export default class NebulaChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 10, 150], [0, 0, 0], { fov: 55 }),
      this.keyframe(0.4, [10, 0, 40], [0, 0, -40], { fov: 60 }),
      this.keyframe(0.75, [-8, -6, -20], [0, 0, -90], { fov: 64, roll: 0.05 }),
      this.keyframe(1.0, [0, 0, -150], [-58, -34, -320], { fov: 56 }),
    ];
  }

  build() {
    const rand = seededRandom(4242);
    this.layers = [];

    for (let i = 0; i < LAYERS; i++) {
      const pal = PALETTES[i % PALETTES.length];
      const mat = new ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: rand() * 100 },
          uScale: { value: lerp(2.2, 4.4, rand()) },
          uOpacity: { value: lerp(0.22, 0.5, rand()) },
          uColorA: { value: new Color(pal[0]) },
          uColorB: { value: new Color(pal[1]) },
          uColorC: { value: new Color(pal[2]) },
        },
      });

      const size = lerp(200, 360, rand());
      const plane = new Mesh(new PlaneGeometry(size, size), mat);
      plane.position.set(
        (rand() * 2 - 1) * 70,
        (rand() * 2 - 1) * 50,
        lerp(140, -150, i / (LAYERS - 1)) + (rand() * 2 - 1) * 12,
      );
      plane.renderOrder = 2;
      this.group.add(plane);
      this.layers.push(plane);
    }

    // Two protostars deep inside the cloud (bloom gives them their halo).
    this.protostars = [HEX.accretionHot, HEX.plasma].map((hex, idx) => {
      const mat = new MeshBasicMaterial({
        color: new Color(hex),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const star = new Mesh(new IcosahedronGeometry(1.6, 3), mat);
      star.position.set(idx === 0 ? -14 : 22, idx === 0 ? 8 : -12, idx === 0 ? -30 : -70);
      this.group.add(star);
      return star;
    });
  }

  update({ elapsed, camera }) {
    for (const plane of this.layers) {
      plane.material.uniforms.uTime.value = elapsed;
      // Billboard every layer to face the camera (group has no rotation).
      plane.quaternion.copy(camera.quaternion);
    }
    // Gentle breathing of the protostars.
    for (let i = 0; i < this.protostars.length; i++) {
      const s = 1.4 + Math.sin(elapsed * (1.5 + i) + i * 2.0) * 0.4;
      this.protostars[i].scale.setScalar(s);
    }
  }
}
