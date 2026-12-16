import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // the built site works from any folder or sub-path
  build: { chunkSizeWarningLimit: 1200 }, // three.js is most of the bundle
});
