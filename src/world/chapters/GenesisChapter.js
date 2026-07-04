import {
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  AdditiveBlending,
  Mesh,
  IcosahedronGeometry,
  MeshBasicMaterial,
  Color,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, smoothstep, clamp } from '../../utils/math.js';

/**
 * Chapter 01 — Genesis.
 *
 * Everything begins as one blindingly small point. At the "bang" the singularity
 * flashes and a shell of primordial matter erupts outward — warm at the core,
 * cooling to blue as it expands into the new void. The camera starts pressed
 * against the point and is thrown back by the expansion; a single shake fires at
 * the moment of ignition.
 *
 * Technique: one additive Points system whose radius is entirely a function of
 * scroll progress (no per-particle simulation on the CPU — the GPU derives each
 * particle's position from its baked direction/speed), plus a bloom-fed core.
 */

const COUNT = 9000;

const vertexShader = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSpeed;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uMaxRadius;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vSeed;
  varying float vExpansion;
  void main() {
    vSeed = aSeed;
    vExpansion = uProgress;
    // Ease-out expansion so the shell decelerates as it fills space.
    float r = (1.0 - pow(1.0 - uProgress, 2.2)) * aSpeed * uMaxRadius;
    vec3 p = aDir * r;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * (0.4 + aSeed);
    gl_PointSize = size * uPixelRatio * (330.0 / max(0.001, -mv.z));
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying float vSeed;
  varying float vExpansion;
  uniform vec3 uHot;
  uniform vec3 uCool;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    float glow = smoothstep(0.5, 0.15, d) * 0.5;
    vec3 col = mix(uHot, uCool, clamp(vExpansion * 1.15, 0.0, 1.0));
    // Fade in at the bang, fade out as the shell dilutes into the void.
    float birth = smoothstep(0.0, 0.12, vExpansion);
    float death = 1.0 - smoothstep(0.72, 1.0, vExpansion);
    float alpha = (core + glow) * birth * death * (0.5 + vSeed * 0.5);
    gl_FragColor = vec4(col, alpha);
  }
`;

export default class GenesisChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 0, 16], [0, 0, 0], { fov: 40 }),
      this.keyframe(0.45, [3, 1.5, -4], [0, 0, 0], { fov: 54, roll: 0.04 }),
      this.keyframe(1.0, [0, 0, -46], [0, 0, -90], { fov: 58 }),
    ];
  }

  build() {
    const rand = seededRandom(1337);
    const positions = new Float32Array(COUNT * 3);
    const dirs = new Float32Array(COUNT * 3);
    const speeds = new Float32Array(COUNT);
    const seeds = new Float32Array(COUNT);

    for (let i = 0; i < COUNT; i++) {
      // Uniform direction on the sphere (avoids clustering at the poles).
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dx = s * Math.cos(theta);
      const dy = s * Math.sin(theta);
      const dz = u;
      dirs[i * 3] = dx;
      dirs[i * 3 + 1] = dy;
      dirs[i * 3 + 2] = dz;
      speeds[i] = 0.25 + rand() * 0.75;
      seeds[i] = rand();
      // Start collapsed at the origin.
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new Float32BufferAttribute(dirs, 3));
    geo.setAttribute('aSpeed', new Float32BufferAttribute(speeds, 1));
    geo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
      uniforms: {
        uProgress: { value: 0 },
        uMaxRadius: { value: 130 },
        uSize: { value: 2.4 },
        uPixelRatio: { value: this.experience.sizes.pixelRatio },
        uHot: { value: new Color(HEX.accretionHot) },
        uCool: { value: new Color(HEX.starBlue) },
      },
    });

    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // The singularity core — bloom turns this basic white sphere into a sun.
    this.coreMat = new MeshBasicMaterial({
      color: new Color(HEX.beyondWhite),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.core = new Mesh(new IcosahedronGeometry(1, 4), this.coreMat);
    this.group.add(this.core);

    this._banged = false;
  }

  onEnter() {
    this._banged = false;
  }

  update({ local, rawLocal }) {
    const p = clamp(rawLocal, 0, 1);
    this.material.uniforms.uProgress.value = p;

    // The core: a violent flash at ignition, then it recedes to a point.
    const flash = smoothstep(0.0, 0.06, local) * (1.0 - smoothstep(0.06, 0.4, local));
    const coreScale = 0.4 + flash * 9.0;
    this.core.scale.setScalar(coreScale);
    this.coreMat.opacity = 0.15 + flash * 0.85;

    // One decisive jolt at the moment of the bang.
    if (!this._banged && local > 0.05) {
      this._banged = true;
      this.experience.director.addShake(0.9);
    }
  }
}
