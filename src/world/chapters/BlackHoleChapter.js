import {
  Mesh,
  SphereGeometry,
  RingGeometry,
  ShaderMaterial,
  MeshBasicMaterial,
  Color,
  AdditiveBlending,
  DoubleSide,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 09 — The Black Hole.
 *
 * The event horizon is a genuinely black, opaque sphere that occludes the stars
 * behind it. Around it spins a hot accretion disk whose plasma shader brightens
 * the *approaching* side (relativistic Doppler beaming, computed in world space
 * so it stays fixed as the disk rotates) and cools from white-hot inner edge to
 * ember outer rim. A camera-facing photon ring hugs the horizon, standing in for
 * gravitational lensing. A continuous low rumble keeps the whole scene tense.
 */

const diskVertex = /* glsl */ `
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

const diskFragment = /* glsl */ `
  precision highp float;
  varying float vRad;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform vec3 uCenter;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uEdge;

  ${snoise}
  ${fbm}

  void main() {
    float r = clamp(vRad, 0.0, 1.0);
    float temp = 1.0 - r;

    vec3 col = mix(uEdge, uMid, smoothstep(0.0, 0.6, temp));
    col = mix(col, uHot, pow(temp, 2.0));

    // Turbulent streaks flowing around the disk.
    vec3 dir = normalize(vWorldPos - uCenter);
    float ang = atan(dir.z, dir.x);
    float streak = fbm(vec3(ang * 3.0, r * 22.0, uTime * 0.5), 4, 2.2, 0.5);
    float bright = 0.35 + 0.5 * (0.5 + 0.5 * streak);

    // Relativistic Doppler beaming — one side brighter (tuned so bloom does not
    // blow the whole frame to white when the camera is close).
    float doppler = 0.5 + 0.5 * dir.x;
    bright *= mix(0.3, 1.15, doppler);

    float edge = smoothstep(0.0, 0.05, r) * smoothstep(1.0, 0.82, r);
    gl_FragColor = vec4(col * bright * 0.85, edge);
  }
`;

export default class BlackHoleChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [40, 25, 150], [0, 0, 0], { fov: 46 }),
      this.keyframe(0.4, [56, 6, 40], [0, 0, 0], { fov: 42, roll: 0.03 }),
      this.keyframe(0.7, [-30, 18, 30], [0, 0, 0], { fov: 44, roll: 0.07 }),
      this.keyframe(1.0, [0, 0, -150], [34, 16, -320], { fov: 54 }),
    ];
  }

  build() {
    // Event horizon — pure black, opaque, occludes the sky.
    this.horizon = new Mesh(
      new SphereGeometry(12, 64, 64),
      new MeshBasicMaterial({ color: 0x000000, fog: false }),
    );
    this.group.add(this.horizon);

    // Accretion disk.
    const inner = 14;
    const outer = 46;
    this.diskMat = new ShaderMaterial({
      vertexShader: diskVertex,
      fragmentShader: diskFragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uInner: { value: inner },
        uOuter: { value: outer },
        uCenter: { value: this.anchor.clone() },
        uHot: { value: new Color(HEX.accretionHot) },
        uMid: { value: new Color(HEX.ignition) },
        uEdge: { value: new Color(HEX.eventHorizon) },
      },
    });
    this.disk = new Mesh(new RingGeometry(inner, outer, 240, 6), this.diskMat);
    this.disk.rotation.x = Math.PI / 2 - 0.32; // tilt for a dramatic 3/4 view
    this.group.add(this.disk);

    // Photon ring — camera-facing halo hugging the horizon (fakes lensing).
    this.photonMat = new MeshBasicMaterial({
      color: new Color(HEX.accretionHot),
      transparent: true,
      opacity: 0.9,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    });
    this.photon = new Mesh(new RingGeometry(12.2, 14.0, 128), this.photonMat);
    this.group.add(this.photon);
  }

  update({ elapsed, delta, camera }) {
    this.diskMat.uniforms.uTime.value = elapsed;
    this.disk.rotation.z += delta * 0.35;
    this.photon.quaternion.copy(camera.quaternion);
    this.photonMat.opacity = 0.42 + Math.sin(elapsed * 2.0) * 0.12;

    // A continuous gravitational rumble (no-op under reduced motion).
    this.experience.director.addShake(0.014);
  }
}
