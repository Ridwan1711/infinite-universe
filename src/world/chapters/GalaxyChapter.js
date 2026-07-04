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
import { seededRandom, gaussian, lerp, TAU } from '../../utils/math.js';

/**
 * Chapter 08 — The Galaxy.
 *
 * ~55k points arranged into logarithmic spiral arms. The signature move is
 * *differential rotation*, computed entirely in the vertex shader: inner stars
 * sweep around faster than outer ones, so the arms wind over time exactly as a
 * real galaxy's do — something a rigid group-rotation can never capture. Colour
 * grades from a hot white bulge to cool blue rim, with violet dust mixed in.
 */

const COUNT = 55000;
const ARMS = 5;
const RADIUS = 120;

const vertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  uniform float uSpin;
  uniform float uPixelRatio;
  uniform float uSize;
  varying vec3 vColor;
  varying float vSeed;
  void main() {
    vColor = aColor;
    vSeed = aSeed;

    // Differential rotation about the galactic Y axis.
    float rad = length(position.xz);
    float ang = atan(position.z, position.x);
    ang += uTime * uSpin / (rad * 0.05 + 1.2);
    vec3 p = vec3(cos(ang) * rad, position.y, sin(ang) * rad);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * uPixelRatio * (300.0 / max(0.001, -mv.z));
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vSeed;
  uniform float uTime;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    float tw = 0.75 + 0.25 * sin(uTime * (1.0 + vSeed * 2.0) + vSeed * 30.0);
    gl_FragColor = vec4(vColor * tw, core);
  }
`;

export default class GalaxyChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 120, 180], [0, 0, 0], { fov: 46 }),
      this.keyframe(0.5, [34, 60, 92], [0, 0, 0], { fov: 44, roll: 0.03 }),
      this.keyframe(1.0, [-10, 10, -170], [-34, -50, -320], { fov: 52 }),
    ];
  }

  build() {
    const rand = seededRandom(31415);
    const positions = new Float32Array(COUNT * 3);
    const colors = new Float32Array(COUNT * 3);
    const sizes = new Float32Array(COUNT);
    const seeds = new Float32Array(COUNT);

    const inner = new Color(HEX.accretionHot);
    const mid = new Color(HEX.solar);
    const outer = new Color(HEX.starBlue);
    const dust = new Color(HEX.nebulaViolet);
    const tmp = new Color();

    for (let i = 0; i < COUNT; i++) {
      const t = Math.pow(rand(), 0.7);
      const rad = t * RADIUS;
      const branch = (i % ARMS) / ARMS * TAU;
      const spin = rad * 0.055;

      const spread = (1.1 - t) * 6.0 + 1.5;
      const rx = gaussian(rand) * spread;
      const ry = gaussian(rand) * spread * 0.35 * (1.0 - t) - 0; // thin, thinner outward
      const rz = gaussian(rand) * spread;

      const ang = branch + spin;
      positions[i * 3] = Math.cos(ang) * rad + rx;
      positions[i * 3 + 1] = ry * (1.0 - t) * 3.0;
      positions[i * 3 + 2] = Math.sin(ang) * rad + rz;

      // Colour by radius, with occasional dust lanes.
      tmp.copy(inner).lerp(mid, Math.min(1, t * 2.0));
      tmp.lerp(outer, Math.max(0, t * 1.4 - 0.4));
      if (rand() > 0.86) tmp.lerp(dust, 0.6);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;

      sizes[i] = lerp(0.5, 2.4, Math.pow(rand(), 2)) * (t < 0.08 ? 2.2 : 1.0);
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
        uSpin: { value: 0.12 },
        uSize: { value: 2.0 },
        uPixelRatio: { value: this.experience.sizes.pixelRatio },
      },
    });

    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // Bright galactic bulge.
    this.core = new Mesh(
      new IcosahedronGeometry(4, 4),
      new MeshBasicMaterial({
        color: new Color(HEX.accretionHot),
        transparent: true,
        opacity: 0.9,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    this.group.add(this.core);
  }

  update({ elapsed }) {
    this.material.uniforms.uTime.value = elapsed;
    const s = 1 + Math.sin(elapsed * 0.8) * 0.08;
    this.core.scale.setScalar(s);
  }
}
