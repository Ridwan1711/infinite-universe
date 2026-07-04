import {
  Mesh,
  CylinderGeometry,
  ShaderMaterial,
  CircleGeometry,
  MeshBasicMaterial,
  Color,
  BackSide,
  AdditiveBlending,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { smoothstep } from '../../utils/math.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 10 — The Wormhole.
 *
 * The camera is threaded straight down the axis of a long, open cylinder viewed
 * from the inside (BackSide). Its shader scrolls energy filaments along the bore
 * and swirls fbm banding around it; the tube itself spins for rotational motion,
 * the FOV blows out to ~78° for a warp-speed punch, and a growing luminous disc
 * at the far mouth blooms into a whiteout that hands off to the next act.
 */

const TUBE_LEN = 340;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  #define TAU 6.28318530718
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColA;
  uniform vec3 uColB;

  ${snoise}
  ${fbm}

  void main() {
    float around = vUv.x;
    float along = vUv.y;
    float t = uTime;

    float swirl = fbm(vec3(around * 8.0, along * 10.0 - t * 1.6, t * 0.2), 4, 2.2, 0.5);

    vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(around * TAU * 3.0 + swirl * 4.0 + t));

    // Longitudinal energy streaks rushing past.
    float streak = pow(0.5 + 0.5 * sin(along * 46.0 - t * 5.0 + swirl * 6.0), 3.0);
    col += streak * 0.7;

    // Depth shading — darker at the near lip, luminous toward the throat.
    col *= mix(0.25, 1.3, along) * (0.5 + swirl);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export default class WormholeChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 0, 150], [0, 0, -40], { fov: 60 }),
      this.keyframe(0.5, [0, 0, 0], [0, 0, -80], { fov: 78, roll: 0.32 }),
      this.keyframe(1.0, [0, 0, -150], [22, 12, -320], { fov: 58, roll: 0.1 }),
    ];
  }

  build() {
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: BackSide,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uColA: { value: new Color(HEX.wormholeA) },
        uColB: { value: new Color(HEX.wormholeB) },
      },
    });

    // Cylinder's axis is Y; rotate so the bore runs along Z (the flight axis).
    const geo = new CylinderGeometry(30, 30, TUBE_LEN, 96, 120, true);
    this.tube = new Mesh(geo, this.material);
    this.tube.rotation.x = Math.PI / 2;
    this.tube.frustumCulled = false;
    this.group.add(this.tube);

    // The luminous throat at the far mouth — blooms into a whiteout.
    this.throatMat = new MeshBasicMaterial({
      color: new Color(HEX.beyondWhite),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.throat = new Mesh(new CircleGeometry(26, 64), this.throatMat);
    this.throat.position.z = -TUBE_LEN * 0.5;
    this.group.add(this.throat);
  }

  update({ elapsed, delta, local, camera }) {
    this.material.uniforms.uTime.value = elapsed;
    this.tube.rotation.z += delta * 0.4; // spin the bore
    this.throat.quaternion.copy(camera.quaternion);
    // Throat brightens as we near the exit, flaring at the very end.
    this.throatMat.opacity = smoothstep(0.55, 1.0, local) * 1.2;
    const s = 1 + smoothstep(0.6, 1.0, local) * 3.0;
    this.throat.scale.setScalar(s);
  }
}
