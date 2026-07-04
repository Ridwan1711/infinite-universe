/**
 * chapters.data.js — the words of the film.
 *
 * Kept separate from the chapter *logic* so a writer/creative-director can edit
 * the narrative without touching rendering code. Keyed by chapter id. The UI
 * pairs these with the title/subtitle already defined in the chapter registry.
 */
export const CHAPTER_COPY = {
  genesis: {
    caption: 'Before time, a single point holds everything that will ever be.',
  },
  starfield: {
    caption: 'From the cooling dark, the first suns draw their breath of fire.',
  },
  nebula: {
    caption: 'Pillars of gas and dust — the nurseries where stars are made.',
  },
  solarSystem: {
    caption: 'A young star gathers a family of worlds from the debris.',
  },
  earthMoon: {
    caption: 'A fragile blue world, and the silver companion that steadies it.',
  },
  asteroidBelt: {
    caption: 'A river of stone — the planet that never was.',
  },
  gasGiant: {
    caption: 'No ground to stand on. Only storms older than civilisation.',
  },
  galaxy: {
    caption: 'One island of light among a hundred billion others.',
  },
  blackHole: {
    caption: 'A wound in spacetime, where even light forgets the way out.',
  },
  wormhole: {
    caption: 'A shortcut folded through the fabric of the cosmos.',
  },
  civilization: {
    caption: 'A pattern in the noise. Someone — something — is speaking.',
  },
  beyond: {
    caption: 'Past every horizon we can measure. The map simply ends.',
  },
};

export default CHAPTER_COPY;
