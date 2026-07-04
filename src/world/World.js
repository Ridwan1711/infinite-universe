import Backdrop from './Backdrop.js';
import { CHAPTERS } from './chapters/index.js';
import { clamp } from '../utils/math.js';

/**
 * World — owns the persistent backdrop and every Chapter instance.
 *
 * Responsibilities:
 *   - instantiate all chapters from the registry (cheap: no GPU work yet),
 *   - lazily build a chapter's GPU content just before the camera reaches it,
 *   - each frame, decide which chapters are within their (padded) window and
 *     update only those — everything else is hidden and skipped, which is the
 *     core of the "pause offscreen work" performance strategy.
 *
 * It deliberately knows nothing about scrolling or the camera path; the Director
 * hands it the current global progress and the shared frame context.
 */
export default class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;

    // Distance (in normalized progress) around a chapter's window within which
    // we (a) build it ahead of time and (b) keep it visible/updating so that
    // cross-fades at act boundaries render both neighbours.
    this.buildPad = 0.1;
    this.activePad = 0.05;

    this.backdrop = new Backdrop(experience);

    /** @type {import('./Chapter.js').default[]} */
    this.chapters = CHAPTERS.map(
      (cfg) => new cfg.Chapter(experience, cfg),
    );
  }

  /** Merge every chapter's camera keyframes into one flat, global list. */
  collectKeyframes() {
    const frames = [];
    for (const chapter of this.chapters) {
      frames.push(...chapter.getCameraKeyframes());
    }
    frames.sort((a, b) => a.at - b.at);
    return frames;
  }

  /**
   * @param {{ global:number, delta:number, elapsed:number,
   *           time:import('../core/Time.js').default,
   *           camera:import('three').PerspectiveCamera,
   *           pointer:{x:number,y:number} }} ctx
   */
  update(ctx) {
    const { global, camera, elapsed } = ctx;

    this.backdrop.update(elapsed, global, camera);

    for (const chapter of this.chapters) {
      const rawLocal = (global - chapter.start) / chapter.span;
      const shouldBuild =
        global > chapter.start - this.buildPad &&
        global < chapter.end + this.buildPad;
      const shouldRun =
        global > chapter.start - this.activePad &&
        global < chapter.end + this.activePad;

      if (shouldBuild) chapter.ensureBuilt();

      if (shouldRun && chapter.built) {
        if (!chapter.active) {
          chapter.active = true;
          chapter.onEnter();
        }
        chapter.setVisible(true);
        chapter.update({
          ...ctx,
          local: clamp(rawLocal, 0, 1),
          rawLocal,
          active: true,
        });
      } else if (chapter.active) {
        chapter.active = false;
        chapter.onExit();
        chapter.setVisible(false);
      } else {
        chapter.setVisible(false);
      }
    }
  }

  dispose() {
    this.backdrop.dispose();
    for (const chapter of this.chapters) chapter.dispose();
  }
}
