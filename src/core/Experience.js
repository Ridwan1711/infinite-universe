import { Scene } from 'three';

import Sizes from './Sizes.js';
import Time from './Time.js';
import Camera from './Camera.js';
import Renderer from './Renderer.js';
import World from '../world/World.js';
import Director from '../engine/Director.js';
import PostFX from '../postprocessing/PostFX.js';
import UI from '../ui/UI.js';

/**
 * Experience — the composition root and single owner of the whole app.
 *
 * Construction order matters and encodes the dependency graph:
 *   Sizes/Time (inputs) → Scene → Camera/Renderer (output) →
 *   World (content) → Director (choreography) → PostFX (grade) → UI (overlay).
 *
 * There is exactly ONE of everything: one scene, one camera, one renderer, one
 * rAF loop. Subsystems never reach for globals — they receive `experience` and
 * pull what they need. That is what keeps this maintainable at team scale.
 *
 * A module-level singleton reference is kept purely for devtools/debugging
 * (`window.__EXPERIENCE__`), never for wiring.
 */
let _instance = null;

export default class Experience {
  constructor(canvas) {
    if (_instance) return _instance;
    _instance = this;

    this.canvas = canvas;

    // Honour the user's motion preference everywhere downstream.
    this.reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.scene = new Scene();

    this.sizes = new Sizes();
    this.time = new Time();

    this.camera = new Camera(this);
    this.renderer = new Renderer(this);

    this.world = new World(this);
    this.director = new Director(this);
    this.postFX = new PostFX(this);
    this.ui = new UI(this);

    // Resize: the single fan-out point for all resolution-dependent systems.
    this.sizes.on('resize', () => this._onResize());

    // The single update loop.
    this.time.on('tick', (delta, elapsed) => this._update(delta, elapsed));

    if (typeof window !== 'undefined') window.__EXPERIENCE__ = this;
  }

  start() {
    this.ui.reveal();
    this.time.start_();
  }

  _onResize() {
    this.camera.resize();
    this.renderer.resize();
    this.postFX.resize();
  }

  _update(delta, elapsed) {
    // 1) Choreography moves the camera, atmosphere and active chapters.
    this.director.update(delta, elapsed);
    // 2) Smooth global exposure toward the Director's target.
    this.renderer.update(delta);
    // 3) UI overlay (progress, chapter title crossfades).
    this.ui.update(delta, this.director.global);
    // 4) Compose + grade + present.
    this.postFX.update(delta, elapsed);
  }

  destroy() {
    this.time.destroy();
    this.sizes.destroy();
    this.director.destroy();
    this.world.dispose();
    this.postFX.dispose();
    this.ui.destroy();
    this.renderer.destroy();
    this.camera.destroy();
    _instance = null;
  }
}
