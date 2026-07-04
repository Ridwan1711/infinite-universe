import {
  Mesh,
  SphereGeometry,
  ShaderMaterial,
  Group,
  Color,
  Vector3,
  AdditiveBlending,
  FrontSide,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { TAU } from '../../utils/math.js';
import snoise from '../../shaders/includes/simplexNoise3d.js';
import fbm from '../../shaders/includes/fbm.js';

/**
 * Chapter 05 — The Pale Blue Dot.
 *
 * The single most detailed body in the film. One sphere runs a surface shader
 * that derives continents from layered fbm, shades them against a fixed sun
 * direction, adds ocean specular, and — crucially — lights the *night* side with
 * procedural city lights along the coastlines. A second, independently rotating
 * sphere carries the clouds; a third, additive Fresnel shell is the atmosphere.
 * The Moon orbits on its own pivot, lit by the same sun so its phase matches
 * Earth's terminator.
 */

const SUN_DIR = new Vector3(1.0, 0.35, 0.55).normalize();

const commonVertex = /* glsl */ `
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

const earthFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  uniform vec3 uSunDir;
  uniform vec3 uOcean;
  uniform vec3 uLandLow;
  uniform vec3 uLandHigh;
  uniform vec3 uCity;
  uniform vec3 uAtmo;

  ${snoise}
  ${fbm}

  void main() {
    vec3 n = normalize(vObjPos);

    // Continents.
    float c = fbm(n * 1.8, 6, 2.1, 0.5) + 0.5 * fbm(n * 4.0, 5, 2.2, 0.5);
    float land = smoothstep(0.04, 0.17, c);
    vec3 landCol = mix(uLandLow, uLandHigh, smoothstep(0.17, 0.55, c));
    vec3 albedo = mix(uOcean, landCol, land);

    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndl = dot(N, L);
    float day = smoothstep(-0.08, 0.28, ndl);

    // Ocean specular (only water, only lit side).
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), 80.0) * (1.0 - land) * day;

    vec3 col = albedo * mix(0.015, 1.15, day);
    col += spec * vec3(0.8, 0.9, 1.0) * 0.7;

    // City lights on the dark land.
    float night = 1.0 - day;
    float cities = smoothstep(0.62, 0.92, fbm(n * 24.0, 4, 2.3, 0.5)) * land * night;
    col += cities * uCity * 2.2;

    // Atmospheric rim.
    float fres = pow(1.0 - max(0.0, dot(N, V)), 3.0);
    col += fres * uAtmo * (0.35 + day * 0.9);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const cloudFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uOpacity;

  ${snoise}
  ${fbm}

  void main() {
    vec3 n = normalize(vObjPos);
    float cl = fbm(n * 2.2 + vec3(0.0, 0.0, uTime * 0.01), 6, 2.2, 0.55)
             + 0.5 * fbm(n * 5.0 - vec3(uTime * 0.015), 4, 2.2, 0.5);
    float alpha = smoothstep(0.12, 0.58, cl);
    float day = smoothstep(-0.1, 0.32, dot(normalize(vWorldNormal), normalize(uSunDir)));
    vec3 col = vec3(1.0) * mix(0.08, 1.0, day);
    gl_FragColor = vec4(col, alpha * uOpacity);
  }
`;

const atmoFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform vec3 uSunDir;
  uniform vec3 uAtmo;
  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(0.0, dot(N, V)), 2.6);
    float lit = smoothstep(-0.35, 0.45, dot(N, normalize(uSunDir)));
    gl_FragColor = vec4(uAtmo, fres * lit * 0.9);
  }
`;

const moonFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldNormal;
  varying vec3 vObjPos;
  uniform vec3 uSunDir;

  ${snoise}
  ${fbm}

  void main() {
    vec3 n = normalize(vObjPos);
    float base = 0.5 + 0.5 * fbm(n * 3.0, 5, 2.2, 0.5);
    float craters = smoothstep(0.32, 0.62, fbm(n * 8.5, 4, 2.3, 0.5));
    float g = mix(0.32, 0.72, base) - craters * 0.16;
    float diff = smoothstep(-0.06, 0.6, dot(normalize(vWorldNormal), normalize(uSunDir)));
    vec3 col = vec3(g) * mix(0.02, 1.0, diff);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export default class EarthMoonChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 6, 150], [0, 0, 0], { fov: 48 }),
      this.keyframe(0.45, [-42, 10, 56], [0, 0, 0], { fov: 44, roll: -0.02 }),
      this.keyframe(1.0, [0, -4, -150], [-40, -44, -300], { fov: 52 }),
    ];
  }

  build() {
    const sun = { value: SUN_DIR };

    // Earth.
    this.earthMat = new ShaderMaterial({
      vertexShader: commonVertex,
      fragmentShader: earthFragment,
      fog: false,
      uniforms: {
        uSunDir: sun,
        uOcean: { value: new Color(HEX.earthOcean) },
        uLandLow: { value: new Color(HEX.earthLand) },
        uLandHigh: { value: new Color(HEX.marsDust) },
        uCity: { value: new Color(HEX.ignition) },
        uAtmo: { value: new Color(HEX.earthAtmo) },
      },
    });
    this.earth = new Mesh(new SphereGeometry(16, 128, 128), this.earthMat);
    this.group.add(this.earth);

    // Clouds.
    this.cloudMat = new ShaderMaterial({
      vertexShader: commonVertex,
      fragmentShader: cloudFragment,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: sun,
        uOpacity: { value: 0.9 },
      },
    });
    this.clouds = new Mesh(new SphereGeometry(16.35, 96, 96), this.cloudMat);
    this.group.add(this.clouds);

    // Atmosphere.
    this.atmoMat = new ShaderMaterial({
      vertexShader: commonVertex,
      fragmentShader: atmoFragment,
      transparent: true,
      depthWrite: false,
      side: FrontSide,
      blending: AdditiveBlending,
      fog: false,
      uniforms: { uSunDir: sun, uAtmo: { value: new Color(HEX.earthAtmo) } },
    });
    this.atmo = new Mesh(new SphereGeometry(17.4, 64, 64), this.atmoMat);
    this.group.add(this.atmo);

    // Moon on its own orbital pivot.
    this.moonPivot = new Group();
    this.moonPivot.rotation.x = 0.18;
    this.moonMat = new ShaderMaterial({
      vertexShader: commonVertex,
      fragmentShader: moonFragment,
      fog: false,
      uniforms: { uSunDir: sun },
    });
    this.moon = new Mesh(new SphereGeometry(4.4, 64, 64), this.moonMat);
    this.moon.position.set(58, 0, 0);
    this.moonPivot.add(this.moon);
    this.group.add(this.moonPivot);
  }

  update({ elapsed, delta }) {
    this.cloudMat.uniforms.uTime.value = elapsed;
    this.earth.rotation.y += delta * 0.05;
    this.clouds.rotation.y += delta * 0.07;
    this.moonPivot.rotation.y += delta * 0.12;
    this.moon.rotation.y += delta * 0.02;
  }
}
