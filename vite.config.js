import { defineConfig } from 'vite';

/**
 * Vite configuration for "The Infinite Universe".
 *
 * We keep the config intentionally lean:
 *  - `three` is heavy, so we split it into its own chunk to keep the app
 *    bundle cache-friendly (three rarely changes between deploys).
 *  - Shaders are authored as ES-module template strings (see /src/shaders),
 *    so we do NOT need a GLSL loader plugin — one less moving part in the
 *    build, and full IDE support for string interpolation of shader chunks.
 */
export default defineConfig({
  root: '.',
  base: './',
  server: {
    host: true,
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2020',
    sourcemap: true,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          vendor: ['gsap', 'lenis'],
        },
      },
    },
  },
});
