import { Group, Vector3 } from 'three';

/**
 * Chapter — the base class every scene of the journey extends.
 *
 * A Chapter is a self-contained "act" of the film. It owns:
 *   - a THREE.Group of content, anchored at a world-space position,
 *   - the materials/geometries it needs (created lazily on first activation),
 *   - a set of *camera keyframes* expressed in GLOBAL scroll-progress space.
 *
 * The Director stitches every chapter's keyframes into ONE continuous camera
 * spline, so transitions between chapters are seamless by construction — no
 * chapter ever "hands off" the camera; they simply contribute waypoints to a
 * single flight path.
 *
 * Lifecycle (driven by World / Director):
 *   ensureBuilt()  → build() once, when the camera first nears this chapter
 *   onEnter()      → chapter becomes the active act
 *   update(ctx)    → every frame while within its (padded) window
 *   onExit()       → chapter leaves the active window
 *   dispose()      → free GPU resources on teardown
 *
 * Subclasses MUST implement build(). Everything else is optional.
 */
export default class Chapter {
  /**
   * @param {import('../core/Experience.js').default} experience
   * @param {{ id:string, title:string, subtitle:string, atmo:string,
   *           index:number, start:number, end:number, anchor:Vector3 }} config
   */
  constructor(experience, config) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;

    this.id = config.id;
    this.title = config.title;
    this.subtitle = config.subtitle;
    this.atmo = config.atmo;
    this.index = config.index;
    this.start = config.start;
    this.end = config.end;
    this.span = this.end - this.start;
    this.anchor = config.anchor.clone();

    this.group = new Group();
    this.group.name = `chapter:${this.id}`;
    this.group.position.copy(this.anchor);
    this.group.visible = false;

    this.built = false;
    this.active = false;
    this.reducedMotion = experience.reducedMotion;
  }

  /** Convert a chapter-local progress (0..1) to global scroll progress. */
  toGlobal(local) {
    return this.start + local * this.span;
  }

  /**
   * Build a camera keyframe anchored to this chapter. `offset` is added to the
   * chapter anchor, so keyframes are authored in comfortable local coordinates.
   */
  keyframe(local, offset, targetOffset, { fov = 48, roll = 0 } = {}) {
    return {
      at: this.toGlobal(local),
      pos: this.anchor.clone().add(new Vector3(...offset)),
      target: this.anchor.clone().add(new Vector3(...targetOffset)),
      fov,
      roll,
    };
  }

  /** Override to return this chapter's contribution to the global camera path. */
  getCameraKeyframes() {
    // Sensible default: a gentle forward push past the anchor.
    return [
      this.keyframe(0.0, [0, 0, 40], [0, 0, 0], { fov: 50 }),
      this.keyframe(1.0, [0, 0, -30], [0, 0, -60], { fov: 46 }),
    ];
  }

  /** Lazily construct GPU content the first time we approach the chapter. */
  ensureBuilt() {
    if (this.built) return;
    this.build();
    this.scene.add(this.group);
    this.built = true;
  }

  /** REQUIRED — subclasses create their geometry/materials here. */
  build() {
    throw new Error(`Chapter "${this.id}" must implement build()`);
  }

  onEnter() {}
  onExit() {}

  /**
   * Per-frame update.
   * @param {{ time:import('../core/Time.js').default, delta:number,
   *           elapsed:number, local:number, active:boolean, global:number,
   *           camera:import('three').PerspectiveCamera,
   *           pointer:{x:number,y:number} }} ctx
   */
  update(_ctx) {}

  setVisible(v) {
    if (this.group.visible !== v) this.group.visible = v;
  }

  /** Helper: dispose an entire subtree's geometries + materials. */
  disposeGroup(root = this.group) {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mat = obj.material;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        for (const key in m) {
          const val = m[key];
          if (val && val.isTexture) val.dispose();
        }
        m.dispose();
      }
    });
  }

  dispose() {
    if (!this.built) return;
    this.disposeGroup();
    this.scene.remove(this.group);
    this.built = false;
  }
}
