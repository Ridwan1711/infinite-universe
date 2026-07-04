import {
  Mesh,
  SphereGeometry,
  ShaderMaterial,
  Group,
  MeshBasicMaterial,
  IcosahedronGeometry,
  Color,
  AdditiveBlending,
  BackSide,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { TAU } from '../../utils/math.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';

/**
 * Chapter 11 — The Signal.
 *
 * A world sheathed in an engineered energy lattice: a procedural grid whose
 * cells pulse and carry travelling "data packets", with a Fresnel rim so the
 * dark sphere glows at its edge. Concentric shell-ripples expand outward — the
 * broadcast itself — each a thin Fresnel shell that swells and fades. Beacon
 * satellites orbit the structure. The palette turns to synthetic teal/green:
 * unmistakably *made*, not born.
 */

const gridVertex = /* glsl */ `
  varying vec3 vObjPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vObjPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const gridFragment = /* glsl */ `
  precision highp float;
  #define TAU 6.28318530718
  #define PI 3.14159265359
  varying vec3 vObjPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform float uTime;
  uniform vec3 uBase;
  uniform vec3 uGrid;
  uniform vec3 uPulse;

  ${snoise}

  void main() {
    vec3 n = normalize(vObjPos);
    float u = atan(n.z, n.x) / TAU + 0.5;
    float v = acos(clamp(n.y, -1.0, 1.0)) / PI;

    // Lattice.
    vec2 g = vec2(u * 48.0, v * 24.0);
    vec2 f = abs(fract(g) - 0.5);
    float grid = smoothstep(0.06, 0.0, min(f.x, f.y));

    // Travelling pulse waves down the latitudes + data packets around.
    float wave = 0.5 + 0.5 * sin(v * PI * 6.0 - uTime * 1.5);
    float packet = smoothstep(0.9, 1.0, sin(u * TAU * 6.0 - uTime * 2.0) * 0.5 + 0.5);
    float energy = grid * (0.35 + wave * 0.65) + packet * grid * 1.5;

    // Node glints.
    float node = smoothstep(0.12, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 3.0 + u * 40.0));

    vec3 col = uBase + uGrid * energy + uPulse * node;

    // Fresnel rim glow.
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(0.0, dot(normalize(vWorldNormal), V)), 2.5);
    col += uPulse * fres * 0.9;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const shellFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(0.0, dot(normalize(vWorldNormal), V)), 2.0);
    gl_FragColor = vec4(uColor, fres * uOpacity);
  }
`;

export default class CivilizationChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 10, 150], [0, 0, 0], { fov: 48 }),
      this.keyframe(0.5, [32, 8, 55], [0, 0, 0], { fov: 44, roll: -0.03 }),
      this.keyframe(1.0, [-6, 0, -150], [-22, -12, -300], { fov: 52 }),
    ];
  }

  build() {
    // The structure.
    this.gridMat = new ShaderMaterial({
      vertexShader: gridVertex,
      fragmentShader: gridFragment,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uBase: { value: new Color(HEX.deepSpace) },
        uGrid: { value: new Color(HEX.signalGreen) },
        uPulse: { value: new Color(HEX.aurora) },
      },
    });
    this.body = new Mesh(new SphereGeometry(20, 128, 128), this.gridMat);
    this.group.add(this.body);

    // Expanding broadcast shells.
    this.shells = [];
    for (let i = 0; i < 4; i++) {
      const mat = new ShaderMaterial({
        vertexShader: gridVertex,
        fragmentShader: shellFragment,
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: AdditiveBlending,
        fog: false,
        uniforms: {
          uColor: { value: new Color(HEX.signalGreen) },
          uOpacity: { value: 0 },
        },
      });
      const shell = new Mesh(new SphereGeometry(1, 48, 48), mat);
      this.group.add(shell);
      this.shells.push({ mesh: shell, mat, phase: i / 4 });
    }

    // Orbiting beacons.
    this.beacons = [];
    for (let i = 0; i < 3; i++) {
      const pivot = new Group();
      pivot.rotation.set((i - 1) * 0.6, i * 1.2, i * 0.3);
      const beacon = new Mesh(
        new IcosahedronGeometry(0.8, 2),
        new MeshBasicMaterial({
          color: new Color(HEX.aurora),
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      beacon.position.x = 30 + i * 5;
      pivot.add(beacon);
      this.group.add(pivot);
      this.beacons.push({ pivot, speed: 0.4 + i * 0.15 });
    }
  }

  update({ elapsed, delta }) {
    this.gridMat.uniforms.uTime.value = elapsed;
    this.body.rotation.y += delta * 0.06;

    for (const s of this.shells) {
      // Each shell repeatedly expands from the surface and fades out.
      const t = (elapsed * 0.18 + s.phase) % 1.0;
      const radius = 20 + t * 100;
      s.mesh.scale.setScalar(radius);
      s.mat.uniforms.uOpacity.value = (1.0 - t) * 0.5;
    }

    for (const b of this.beacons) b.pivot.rotation.y += b.speed * delta;
  }
}
