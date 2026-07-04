/**
 * math.js — small, dependency-free numeric helpers.
 *
 * These are the vocabulary of the whole experience: every camera move, every
 * easing curve, every parallax offset is expressed with them. Keeping them in
 * one audited place means the motion language is consistent everywhere.
 */

/** Clamp `v` into the inclusive range [min, max]. */
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** Clamp into [0, 1]. */
export const saturate = (v) => clamp(v, 0, 1);

/** Linear interpolation. */
export const lerp = (a, b, t) => a + (b - a) * t;

/** Inverse lerp — where does `v` sit between a and b, as 0..1. */
export const invLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));

/** Remap `v` from [inMin,inMax] to [outMin,outMax] (unclamped). */
export const map = (v, inMin, inMax, outMin, outMax) =>
  lerp(outMin, outMax, invLerp(inMin, inMax, v));

/** Remap and clamp to the output range. */
export const mapClamped = (v, inMin, inMax, outMin, outMax) =>
  clamp(map(v, inMin, inMax, outMin, outMax), Math.min(outMin, outMax), Math.max(outMin, outMax));

/** Hermite smoothstep between edge0 and edge1. */
export const smoothstep = (edge0, edge1, x) => {
  const t = saturate(invLerp(edge0, edge1, x));
  return t * t * (3 - 2 * t);
};

/** Even smoother 5th-order interpolation (Ken Perlin's smootherstep). */
export const smootherstep = (edge0, edge1, x) => {
  const t = saturate(invLerp(edge0, edge1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/**
 * Frame-rate independent damping — the exponential-decay cousin of lerp.
 * `lambda` is the responsiveness (higher = snappier). `dt` in seconds.
 * Use this instead of `lerp(a, b, 0.1)` in tick loops so behaviour does not
 * change with frame rate.
 */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Wrap a value into [0, range). */
export const wrap = (v, range) => ((v % range) + range) % range;

/** Ping-pong a value in [0, range]. */
export const pingPong = (v, range) => range - Math.abs(wrap(v, range * 2) - range);

/** Convert degrees to radians. */
export const toRad = (deg) => (deg * Math.PI) / 180;

/** A tiny deterministic pseudo-random generator (mulberry32). */
export const seededRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Gaussian-ish random in [-1, 1] built from a uniform generator. */
export const gaussian = (rand) => (rand() + rand() + rand() - 1.5) / 1.5;

export const TAU = Math.PI * 2;
export const HALF_PI = Math.PI / 2;
