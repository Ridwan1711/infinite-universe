import EventEmitter from './EventEmitter.js';

/**
 * Sizes — the single source of truth for viewport dimensions and pixel ratio.
 *
 * Emits `resize` (debounced across a frame) so the renderer, camera and any
 * resolution-dependent shaders update exactly once per layout change instead of
 * thrashing on every `resize` event the browser fires while dragging.
 */
export default class Sizes extends EventEmitter {
  constructor() {
    super();

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.aspect = this.width / this.height;
    // Cap the device pixel ratio at 2 — beyond that the fragment cost explodes
    // for essentially no perceptible gain on the effects we run.
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.portrait = this.height > this.width;

    this._rafId = null;
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('orientationchange', this._onResize, { passive: true });
  }

  _onResize() {
    // Coalesce bursts of resize events into a single update on the next frame.
    if (this._rafId !== null) return;
    this._rafId = requestAnimationFrame(() => {
      this._rafId = null;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.aspect = this.width / this.height;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      this.portrait = this.height > this.width;
      this.emit('resize');
    });
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    if (this._rafId !== null) cancelAnimationFrame(this._rafId);
    super.destroy();
  }
}
