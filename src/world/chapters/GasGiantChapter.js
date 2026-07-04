import {
  Mesh,
  SphereGeometry,
  RingGeometry,
  ShaderMaterial,
  Color,
  Vector3,
  DoubleSide,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 07 — The Gas Giant.
 *
 * A Jupiter-scale world of latitudinal bands sheared by turbulence, with a great
 * storm that churns via animated fbm. A procedurally-banded ring system (its own
 * shader, alpha driven by radial noise with Cassini-style gaps) circles the
 * equator. The camera skims low across the limb so the planet fills the frame.
 */

const SUN_DIR = new Vector3(1.0, 0.3, 0.5).normalize();

const bodyVertex = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  void main() {
    vObjPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const bodyFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uBandA;
  uniform vec3 uBandB;
  uniform vec3 uStorm;

  ${snoise}
  ${fbm}

  void main() {
    vec3 n = normalize(vObjPos);
    float lat = n.y;

    // Zonal flow: bands sheared by turbulence that drifts in longitude.
    float turb = fbm(vec3(n.x * 2.0, n.y * 9.0, n.z * 2.0) + vec3(uTime * 0.05, 0.0, 0.0), 5, 2.2, 0.5);
    float band = 0.5 + 0.5 * sin(lat * 11.0 + turb * 2.6);
    vec3 col = mix(uBandA, uBandB, band);

    // The great storm — an oval vortex, swirling.
    vec3 sc = normalize(vec3(0.55, -0.28, 0.78));
    float dstorm = distance(n, sc);
    float swirl = fbm(n * 6.0 + vec3(uTime * 0.12), 4, 2.2, 0.5);
    float storm = smoothstep(0.34, 0.02, dstorm);
    col = mix(col, uStorm, storm * (0.55 + 0.45 * swirl));

    // Lighting + limb darkening.
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float diff = smoothstep(-0.25, 0.65, dot(N, normalize(uSunDir)));
    col *= mix(0.05, 1.15, diff);
    float limb = pow(max(0.0, dot(N, V)), 0.6);
    col *= mix(0.7, 1.0, limb);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ringVertex = /* glsl */ `
  varying float vRad;
  varying vec3 vWorldPos;
  uniform float uInner;
  uniform float uOuter;
  void main() {
    float radius = length(position.xy);
    vRad = (radius - uInner) / (uOuter - uInner);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ringFragment = /* glsl */ `
  precision highp float;
  varying float vRad;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform vec3 uColor;

  ${snoise}
  ${fbm}

  void main() {
    float r = clamp(vRad, 0.0, 1.0);
    float grain = fbm(vec3(r * 60.0, uTime * 0.02, 0.0), 4, 2.2, 0.5);
    float bands = 0.45 + 0.5 * sin(r * 90.0 + grain * 3.0);

    // Cassini-style gaps.
    float gaps = smoothstep(0.02, 0.06, abs(fract(r * 7.0 + 0.15) - 0.5));

    float edge = smoothstep(0.0, 0.05, r) * smoothstep(1.0, 0.9, r);
    float a = bands * gaps * edge * 0.6;

    gl_FragColor = vec4(uColor * (0.6 + bands * 0.6), a);
  }
`;

export default class GasGiantChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [72, 12, 150], [0, 0, 0], { fov: 46 }),
      this.keyframe(0.5, [42, 6, 34], [0, 0, 0], { fov: 42, roll: 0.03 }),
      this.keyframe(1.0, [-6, 4, -150], [-28, 24, -300], { fov: 52 }),
    ];
  }

  build() {
    this.bodyMat = new ShaderMaterial({
      vertexShader: bodyVertex,
      fragmentShader: bodyFragment,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: SUN_DIR },
        uBandA: { value: new Color(HEX.gasBandA) },
        uBandB: { value: new Color(HEX.gasBandB) },
        uStorm: { value: new Color(HEX.marsRust) },
      },
    });
    this.body = new Mesh(new SphereGeometry(40, 128, 128), this.bodyMat);
    this.body.rotation.z = 0.12;
    this.group.add(this.body);

    const inner = 56;
    const outer = 92;
    this.ringMat = new ShaderMaterial({
      vertexShader: ringVertex,
      fragmentShader: ringFragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uInner: { value: inner },
        uOuter: { value: outer },
        uColor: { value: new Color(HEX.gasBandA) },
      },
    });
    this.ring = new Mesh(new RingGeometry(inner, outer, 220, 1), this.ringMat);
    this.ring.rotation.x = Math.PI / 2 + 0.12;
    this.group.add(this.ring);
  }

  update({ elapsed, delta }) {
    this.bodyMat.uniforms.uTime.value = elapsed;
    this.ringMat.uniforms.uTime.value = elapsed;
    this.body.rotation.y += delta * 0.04;
  }
}
