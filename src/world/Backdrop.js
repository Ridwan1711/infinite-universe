import {
  BackSide,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Color,
} from 'three';
import { vertexShader, fragmentShader } from '../shaders/chapters/starDome.js';
import { HEX } from '../utils/palette.js';
import { smoothstep } from '../utils/math.js';

/**
 * Backdrop — the always-present procedural starfield sky.
 *
 * Owned by World (not a Chapter) because it must persist across every act. It
 * is a large inside-out sphere whose fragment shader draws layered, twinkling
 * stars and a galactic band. The sphere is re-centred on the camera each frame
 * so the stars behave as if infinitely far away, and its opacity fades in as
 * the universe lights up after Genesis.
 */
export default class Backdrop {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: BackSide,
      fog: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uWarm: { value: new Color(HEX.starWarm) },
        uCool: { value: new Color(HEX.starBlue) },
      },
    });

    // Big enough to sit behind the entire journey; renders first (renderOrder).
    this.mesh = new Mesh(new SphereGeometry(3000, 48, 32), this.material);
    this.mesh.renderOrder = -1000;
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  update(elapsed, global, camera) {
    this.material.uniforms.uTime.value = elapsed;
    // Stars fade in across Genesis → First Light, then stay lit.
    this.material.uniforms.uOpacity.value = smoothstep(0.02, 0.13, global);
    this.mesh.position.copy(camera.position);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
