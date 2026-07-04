import rotate from '../includes/rotate.js';
import snoise from '../includes/simplexNoise3d.js';
import fbm from '../includes/fbm.js';

/**
 * starDome — the persistent procedural sky.
 *
 * Rendered on the inside of a huge sphere that follows the camera, so the stars
 * sit "at infinity" behind everything. Three layers of cell-scattered stars
 * (near/mid/far) give real parallax-free depth, each twinkling on its own phase.
 * A faint fbm "galactic band" adds the milky river of light across the sky.
 *
 * Uniforms:
 *   uTime      seconds
 *   uOpacity   0..1 global fade (0 during Genesis, 1 once stars have ignited)
 *   uWarm/uCool star tint colours
 */
export const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const fragmentShader = /* glsl */ `
precision highp float;
varying vec3 vDir;

uniform float uTime;
uniform float uOpacity;
uniform vec3 uWarm;
uniform vec3 uCool;

${rotate}
${snoise}
${fbm}

// One layer of cell-scattered stars.
float starLayer(vec3 dir, float scale, float density, float twinkleSpeed, out vec3 tint) {
  vec3 p = dir * scale;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  vec3 rnd = hash33(id);
  tint = mix(uCool, uWarm, rnd.x);
  if (rnd.z < 1.0 - density) return 0.0;

  vec3 center = (rnd.xyz - 0.5) * 0.7;
  float d = length(f - center);
  float core = smoothstep(0.09, 0.0, d);
  float glow = smoothstep(0.32, 0.0, d) * 0.25;
  float twinkle = 0.55 + 0.45 * sin(uTime * twinkleSpeed * (0.4 + rnd.y) + rnd.x * 40.0);
  return (core + glow) * twinkle * (0.35 + 0.65 * rnd.y);
}

void main() {
  vec3 dir = normalize(vDir);

  vec3 tintA, tintB, tintC;
  float s =
      starLayer(dir, 90.0,  0.10, 3.0, tintA) * 1.0
    + starLayer(dir, 190.0, 0.08, 4.5, tintB) * 0.7
    + starLayer(dir, 360.0, 0.06, 6.0, tintC) * 0.45;

  vec3 col = s * mix(tintA, tintB, 0.5);

  // Galactic band — a soft river of unresolved light.
  float band = fbm(dir * 3.0 + vec3(0.0, 0.0, uTime * 0.01), 5, 2.1, 0.55);
  band = smoothstep(0.15, 0.9, band);
  float bandMask = smoothstep(0.55, 0.0, abs(dot(dir, vec3(0.2, 1.0, 0.1)) * 0.9));
  col += bandMask * band * mix(uCool, uWarm, 0.4) * 0.06;

  // Very slight deep-space base glow so the void is never pure black.
  col += uCool * 0.008;

  gl_FragColor = vec4(col * uOpacity, 1.0);
}
`;

export default { vertexShader, fragmentShader };
