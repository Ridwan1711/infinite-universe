/**
 * Fractal Brownian Motion + a domain-warped variant.
 *
 * Requires `snoise(vec3)` to be included earlier in the shader (see
 * simplexNoise3d.js). fbm layers several octaves of simplex noise to build the
 * rich, self-similar detail that reads as gas, dust and cloud.
 *
 * `fbmWarp` folds the domain through itself for the swirling, filamentary look
 * of real nebulae — far more organic than plain fbm.
 */
export default /* glsl */ `
float fbm(vec3 p, int octaves, float lacunarity, float gain) {
  float amp = 0.5;
  float freq = 1.0;
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += amp * snoise(p * freq);
    freq *= lacunarity;
    amp *= gain;
  }
  return sum;
}

// Domain-warped fbm. Returns value in ~[-1,1] plus writes the warp vector so
// callers can reuse it for colour separation.
float fbmWarp(vec3 p, out vec3 warp, float t) {
  vec3 q = vec3(
    fbm(p + vec3(0.0, 0.0, t * 0.05), 4, 2.0, 0.5),
    fbm(p + vec3(5.2, 1.3, t * 0.04), 4, 2.0, 0.5),
    fbm(p + vec3(1.7, 9.2, t * 0.03), 4, 2.0, 0.5)
  );
  vec3 r = vec3(
    fbm(p + 4.0 * q + vec3(1.7, 9.2, 0.0), 4, 2.0, 0.5),
    fbm(p + 4.0 * q + vec3(8.3, 2.8, 0.0), 4, 2.0, 0.5),
    fbm(p + 4.0 * q + vec3(2.3, 6.1, 0.0), 4, 2.0, 0.5)
  );
  warp = r;
  return fbm(p + 4.0 * r, 5, 2.0, 0.5);
}
`;
