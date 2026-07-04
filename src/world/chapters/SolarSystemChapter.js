import {
  Mesh,
  SphereGeometry,
  RingGeometry,
  ShaderMaterial,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PointLight,
  AmbientLight,
  Group,
  Color,
  AdditiveBlending,
  DoubleSide,
  BackSide,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, lerp, TAU } from '../../utils/math.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 04 — The Solar System.
 *
 * A procedural plasma star anchors a family of worlds. The sun is a single
 * sphere whose surface is animated fbm granulation with a Fresnel corona; bloom
 * turns its bright limb into real glare. A point light at its core physically
 * lights the orbiting planets (standard PBR materials), each on its own pivot so
 * they revolve at Keplerian-ish rates while spinning on their axes.
 */

const sunVertex = /* glsl */ `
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

const sunFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  uniform float uTime;
  uniform vec3 uCore;
  uniform vec3 uHot;
  uniform vec3 uFlare;

  ${snoise}
  ${fbm}

  void main() {
    vec3 n = normalize(vObjPos);
    float granules = fbm(n * 3.4 + vec3(0.0, 0.0, uTime * 0.08), 5, 2.2, 0.55);
    float fine = fbm(n * 9.0 - vec3(uTime * 0.04), 4, 2.3, 0.5);
    float heat = 0.5 + 0.5 * granules + 0.28 * fine;

    vec3 col = mix(uCore, uHot, clamp(heat, 0.0, 1.0));
    col = mix(col, uFlare, smoothstep(0.65, 1.15, heat));

    // Corona — bright, Fresnel-driven limb.
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(0.0, dot(vWorldNormal, viewDir)), 3.0);
    col += fres * uFlare * 1.6;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export default class SolarSystemChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [60, 20, 150], [0, 0, 0], { fov: 50 }),
      this.keyframe(0.5, [30, 8, 62], [0, 0, 0], { fov: 46, roll: 0.02 }),
      this.keyframe(1.0, [-10, 0, -150], [38, 28, -300], { fov: 52 }),
    ];
  }

  build() {
    const rand = seededRandom(7);

    // --- The star --------------------------------------------------------
    this.sunMat = new ShaderMaterial({
      vertexShader: sunVertex,
      fragmentShader: sunFragment,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uCore: { value: new Color(HEX.ember) },
        uHot: { value: new Color(HEX.ignition) },
        uFlare: { value: new Color(HEX.accretionHot) },
      },
    });
    this.sun = new Mesh(new SphereGeometry(14, 96, 96), this.sunMat);
    this.group.add(this.sun);

    // A faint additive corona shell for extra atmosphere.
    this.coronaMat = new MeshBasicMaterial({
      color: new Color(HEX.ignition),
      transparent: true,
      opacity: 0.25,
      side: BackSide,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.corona = new Mesh(new SphereGeometry(18, 48, 48), this.coronaMat);
    this.group.add(this.corona);

    // Light + fill so the planets read as lit spheres.
    this.light = new PointLight(new Color(HEX.solar), 6.0, 600, 1.4);
    this.group.add(this.light);
    this.group.add(new AmbientLight(new Color(HEX.starBlue), 0.12));

    // --- The planets -----------------------------------------------------
    const planetColors = [
      HEX.marsRust,
      HEX.earthOcean,
      HEX.gasBandA,
      HEX.nebulaTeal,
      HEX.marsDust,
    ];
    this.planets = [];
    let orbit = 30;
    for (let i = 0; i < 5; i++) {
      orbit += lerp(12, 22, rand());
      const pivot = new Group();
      pivot.rotation.x = (rand() * 2 - 1) * 0.18; // slightly inclined orbits
      pivot.rotation.y = rand() * TAU;

      const radius = lerp(1.6, 4.2, rand());
      const mat = new MeshStandardMaterial({
        color: new Color(planetColors[i]),
        roughness: 0.85,
        metalness: 0.0,
      });
      const planet = new Mesh(new SphereGeometry(radius, 40, 40), mat);
      planet.position.x = orbit;

      pivot.add(planet);
      this.group.add(pivot);

      // Orbit ring — a thin, faint annulus in the orbital plane.
      const ring = new Mesh(
        new RingGeometry(orbit - 0.06, orbit + 0.06, 128),
        new MeshBasicMaterial({
          color: new Color(HEX.starBlue),
          transparent: true,
          opacity: 0.12,
          side: DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      pivot.add(ring);

      this.planets.push({
        pivot,
        planet,
        speed: lerp(0.05, 0.25, 1 - i / 5) * (rand() > 0.5 ? 1 : 1),
        spin: lerp(0.3, 1.2, rand()),
      });
    }
  }

  update({ elapsed, delta, camera }) {
    this.sunMat.uniforms.uTime.value = elapsed;
    this.corona.quaternion.copy(camera.quaternion);
    const pulse = 1 + Math.sin(elapsed * 0.6) * 0.02;
    this.corona.scale.setScalar(pulse);

    for (const p of this.planets) {
      p.pivot.rotation.y += p.speed * delta;
      p.planet.rotation.y += p.spin * delta;
    }
  }
}
