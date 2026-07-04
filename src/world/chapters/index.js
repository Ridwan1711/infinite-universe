import { Vector3 } from 'three';

import GenesisChapter from './GenesisChapter.js';
import StarfieldChapter from './StarfieldChapter.js';
import NebulaChapter from './NebulaChapter.js';
import SolarSystemChapter from './SolarSystemChapter.js';
import EarthMoonChapter from './EarthMoonChapter.js';
import AsteroidBeltChapter from './AsteroidBeltChapter.js';
import GasGiantChapter from './GasGiantChapter.js';
import GalaxyChapter from './GalaxyChapter.js';
import BlackHoleChapter from './BlackHoleChapter.js';
import WormholeChapter from './WormholeChapter.js';
import CivilizationChapter from './CivilizationChapter.js';
import BeyondChapter from './BeyondChapter.js';

/**
 * The journey, as an ordered table. This is the single place that defines:
 *   - the sequence of acts,
 *   - each act's narrative copy (title/subtitle),
 *   - its atmosphere key (see utils/palette.js ATMOSPHERE),
 *   - its world-space anchor (where its content lives — the camera path is
 *     authored relative to these),
 *   - its `weight`, i.e. how much scroll distance the act occupies.
 *
 * Ranges (start/end in normalized scroll progress) are DERIVED from the weights
 * so re-pacing the film is a one-number edit, never a manual re-tabulation.
 */
const RAW = [
  { id: 'genesis',      title: 'Genesis',              subtitle: 'The first light of creation',        atmo: 'genesis',      anchor: [0, 0, 0],       weight: 0.9, Chapter: GenesisChapter },
  { id: 'starfield',    title: 'First Light',          subtitle: 'The earliest stars ignite',          atmo: 'starfield',    anchor: [0, 0, -260],    weight: 0.9, Chapter: StarfieldChapter },
  { id: 'nebula',       title: 'The Nebula',           subtitle: 'Clouds where stars are born',         atmo: 'nebula',       anchor: [34, 22, -540],  weight: 1.2, Chapter: NebulaChapter },
  { id: 'solarSystem',  title: 'The Solar System',     subtitle: 'A star and its children',             atmo: 'solarSystem',  anchor: [-24, -12, -860], weight: 1.0, Chapter: SolarSystemChapter },
  { id: 'earthMoon',    title: 'The Pale Blue Dot',    subtitle: 'Earth and her Moon',                  atmo: 'earthMoon',    anchor: [14, 16, -1140], weight: 1.1, Chapter: EarthMoonChapter },
  { id: 'asteroidBelt', title: 'The Asteroid Belt',    subtitle: 'Debris of a forming world',           atmo: 'asteroidBelt', anchor: [-18, -22, -1420], weight: 0.9, Chapter: AsteroidBeltChapter },
  { id: 'gasGiant',     title: 'The Gas Giant',        subtitle: 'A world of endless storms',           atmo: 'gasGiant',     anchor: [28, 10, -1700], weight: 0.9, Chapter: GasGiantChapter },
  { id: 'galaxy',       title: 'The Galaxy',           subtitle: 'A hundred billion suns',              atmo: 'galaxy',       anchor: [0, 34, -2020],  weight: 1.1, Chapter: GalaxyChapter },
  { id: 'blackHole',    title: 'The Black Hole',       subtitle: 'Where light surrenders',              atmo: 'blackHole',    anchor: [-34, -16, -2360], weight: 1.3, Chapter: BlackHoleChapter },
  { id: 'wormhole',     title: 'The Wormhole',         subtitle: 'A fold in space and time',            atmo: 'wormhole',     anchor: [0, 0, -2700],   weight: 1.2, Chapter: WormholeChapter },
  { id: 'civilization', title: 'The Signal',           subtitle: 'We are not alone',                    atmo: 'civilization', anchor: [22, 12, -3020],  weight: 1.0, Chapter: CivilizationChapter },
  { id: 'beyond',       title: 'Beyond',               subtitle: 'The edge of the observable',          atmo: 'beyond',       anchor: [0, 0, -3320],   weight: 0.9, Chapter: BeyondChapter },
];

const totalWeight = RAW.reduce((sum, c) => sum + c.weight, 0);

let cursor = 0;
export const CHAPTERS = RAW.map((def, index) => {
  const start = cursor / totalWeight;
  cursor += def.weight;
  const end = cursor / totalWeight;
  return {
    id: def.id,
    title: def.title,
    subtitle: def.subtitle,
    atmo: def.atmo,
    index,
    start,
    end,
    anchor: new Vector3(...def.anchor),
    Chapter: def.Chapter,
  };
});

export default CHAPTERS;
