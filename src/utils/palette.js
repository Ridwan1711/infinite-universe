import { Color } from 'three';

/**
 * palette.js — the colour language of the journey.
 *
 * Every chapter draws from a shared, art-directed palette so the whole film
 * feels of a piece. Colours are stored as hex and lazily converted to
 * THREE.Color instances. We keep the raw hex around too for CSS / UI use.
 *
 * The palette is deliberately cinematic: deep desaturated voids, with a small
 * number of saturated "hero" accents (ignition orange, plasma cyan, magenta
 * event-horizon) that we spend sparingly for maximum impact.
 */
export const HEX = {
  void: '#02030a',
  deepSpace: '#050815',
  ink: '#0a0f22',

  starWarm: '#fff2d6',
  starCool: '#bcd4ff',
  starBlue: '#7aa2ff',

  ember: '#ff7a3c',
  ignition: '#ffb45a',
  solar: '#ffd27a',

  plasma: '#48e0ff',
  aurora: '#5affc9',

  nebulaMagenta: '#c94bff',
  nebulaPink: '#ff5c8a',
  nebulaViolet: '#6a3cff',
  nebulaTeal: '#2ad2c9',

  earthOcean: '#1b4a8a',
  earthLand: '#2f6b3a',
  earthAtmo: '#8ec5ff',

  marsRust: '#c1440e',
  marsDust: '#e08a5a',

  gasBandA: '#d8b48c',
  gasBandB: '#a5744c',

  eventHorizon: '#ff8a2b',
  accretionHot: '#fff1c9',

  wormholeA: '#7b5cff',
  wormholeB: '#37f0d0',

  signalGreen: '#79ffcf',
  beyondWhite: '#f4f7ff',
};

/** Cache of THREE.Color instances keyed by hex string. */
const _cache = new Map();

/** Get a (cached, shared — do not mutate) THREE.Color for a hex value. */
export const color = (hex) => {
  if (!_cache.has(hex)) _cache.set(hex, new Color(hex));
  return _cache.get(hex);
};

/** Get a fresh, mutable THREE.Color for a hex value. */
export const colorOf = (hex) => new Color(hex);

/**
 * Named per-chapter atmospheric targets. The Director cross-fades the
 * renderer/fog toward the active chapter's values, which is what sells the
 * sense of moving between distinct regions of space.
 *   fog       — FogExp2 colour (also drives the CSS body background tint)
 *   exposure  — ACES tone-mapping exposure (the camera's "iris")
 *   density   — FogExp2 density (atmospheric perspective / depth haze)
 *   bloom     — UnrealBloom strength for the act
 */
export const ATMOSPHERE = {
  genesis:      { fog: '#050211', exposure: 0.7,  density: 0.00060, bloom: 1.5 },
  starfield:    { fog: '#03040d', exposure: 1.0,  density: 0.00022, bloom: 1.1 },
  nebula:       { fog: '#0a0518', exposure: 1.15, density: 0.00070, bloom: 1.3 },
  solarSystem:  { fog: '#05040a', exposure: 1.0,  density: 0.00028, bloom: 1.2 },
  earthMoon:    { fog: '#02050f', exposure: 1.05, density: 0.00030, bloom: 1.0 },
  asteroidBelt: { fog: '#0a0806', exposure: 0.95, density: 0.00040, bloom: 0.8 },
  gasGiant:     { fog: '#0c0803', exposure: 1.0,  density: 0.00034, bloom: 0.9 },
  galaxy:       { fog: '#04030a', exposure: 1.1,  density: 0.00024, bloom: 1.2 },
  blackHole:    { fog: '#010104', exposure: 1.0,  density: 0.00040, bloom: 0.8 },
  wormhole:     { fog: '#02040f', exposure: 1.1,  density: 0.00050, bloom: 1.05 },
  civilization: { fog: '#02110d', exposure: 1.05, density: 0.00045, bloom: 1.1 },
  beyond:       { fog: '#eef3ff', exposure: 1.6,  density: 0.00040, bloom: 1.8 },
};
