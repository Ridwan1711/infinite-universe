import './styles/main.css';
import Experience from './core/Experience.js';

/**
 * main.js — the ignition sequence.
 *
 * Responsibilities are deliberately tiny:
 *   1. Verify the browser can actually run WebGL. If not, leave the accessible
 *      HTML fallback in place and stop — no broken black screen.
 *   2. Boot the single Experience instance and start it.
 *   3. Surface any fatal boot error gracefully instead of failing silently.
 *
 * Everything else lives inside the modular Experience graph.
 */

/** Cheap, non-destructive WebGL capability probe. */
function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch (_e) {
    return false;
  }
}

function showFatal(message) {
  const fallback = document.getElementById('fallback');
  if (fallback) {
    fallback.style.display = '';
    const note = fallback.querySelector('.fallback__note');
    if (note && message) note.textContent = message;
  }
  document.documentElement.classList.add('no-webgl');
}

function boot() {
  // Always begin the journey at Genesis, regardless of the browser trying to
  // restore a previous scroll position (bfcache, refresh mid-scroll, etc.).
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const canvas = document.getElementById('webgl');

  if (!canvas || !hasWebGL()) {
    showFatal(
      'Your browser could not initialise WebGL, which this experience requires. ' +
        'Try a recent version of Chrome, Edge, Firefox or Safari with hardware acceleration enabled.',
    );
    return;
  }

  try {
    const experience = new Experience(canvas);
    experience.start();

    // Free the GPU context cleanly if the page is torn down (SPA navigations,
    // hot reloads in dev, bfcache eviction).
    window.addEventListener('pagehide', () => experience.destroy(), { once: true });
  } catch (err) {
    console.error('[The Infinite Universe] Fatal boot error:', err);
    showFatal('The experience failed to start due to an unexpected error.');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
