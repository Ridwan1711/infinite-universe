import {
  InstancedMesh,
  IcosahedronGeometry,
  MeshStandardMaterial,
  DirectionalLight,
  AmbientLight,
  Object3D,
  Color,
  Vector3,
} from 'three';
import Chapter from '../Chapter.js';
import { HEX } from '../../utils/palette.js';
import { seededRandom, lerp, TAU } from '../../utils/math.js';

/**
 * Chapter 06 — The Asteroid Belt.
 *
 * A single InstancedMesh draws the entire belt in one draw call. Each asteroid
 * keeps its own orbital angle and tumble, and we recompose all instance
 * matrices each frame — cheap for ~700 bodies and worth it: real per-rock
 * rotation is what makes a belt feel alive rather than a static particle ring.
 * A distant directional "sun" rakes across them for dramatic, long shadows of
 * light and dark. Fog gives the far rocks true atmospheric depth.
 */

const COUNT = 700;
const SUN_DIR = new Vector3(1.0, 0.4, 0.6).normalize();

export default class AsteroidBeltChapter extends Chapter {
  getCameraKeyframes() {
    return [
      this.keyframe(0.0, [0, 20, 150], [0, 0, 0], { fov: 52 }),
      this.keyframe(0.5, [5, 2, 20], [0, 0, -60], { fov: 62, roll: 0.04 }),
      this.keyframe(1.0, [0, 0, -150], [46, 32, -300], { fov: 54 }),
    ];
  }

  build() {
    const rand = seededRandom(555);

    // One lumpy rock geometry, deformed once, reused for every instance.
    const geo = new IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = 0.72 + rand() * 0.55;
      v.multiplyScalar(n);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    const mat = new MeshStandardMaterial({
      color: new Color(HEX.marsDust).multiplyScalar(0.5),
      roughness: 0.95,
      metalness: 0.02,
      flatShading: true,
    });

    this.mesh = new InstancedMesh(geo, mat, COUNT);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);

    // Lighting.
    this.sun = new DirectionalLight(new Color(HEX.solar), 2.6);
    this.sun.position.copy(SUN_DIR);
    this.group.add(this.sun);
    this.group.add(new AmbientLight(new Color(HEX.starBlue), 0.08));

    // Per-rock orbital + tumble state.
    this.rocks = new Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      this.rocks[i] = {
        radius: lerp(30, 130, Math.sqrt(rand())),
        angle: rand() * TAU,
        orbitSpeed: lerp(0.03, 0.12, rand()) * (rand() > 0.5 ? 1 : -1),
        y: (rand() * 2 - 1) * 9,
        scale: lerp(0.3, 3.2, Math.pow(rand(), 2)),
        spinAxis: new Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(),
        spinSpeed: lerp(0.2, 1.4, rand()) * (rand() > 0.5 ? 1 : -1),
        spinAngle: rand() * TAU,
      };
    }

    this._dummy = new Object3D();
  }

  update({ delta }) {
    const d = this._dummy;
    for (let i = 0; i < COUNT; i++) {
      const r = this.rocks[i];
      r.angle += r.orbitSpeed * delta;
      r.spinAngle += r.spinSpeed * delta;

      d.position.set(Math.cos(r.angle) * r.radius, r.y, Math.sin(r.angle) * r.radius);
      d.quaternion.setFromAxisAngle(r.spinAxis, r.spinAngle);
      d.scale.setScalar(r.scale);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
