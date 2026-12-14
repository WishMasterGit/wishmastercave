import { defineConfig } from 'vite'
import sitePlugin from './build/plugin.js'

export default defineConfig({
  appType: 'mpa',
  build: {
    outDir: 'dist',
    assetsDir: '_app',
    emptyOutDir: true,
    // alphaTab is one 1.2 MB module, loaded only on pages with a score.
    chunkSizeWarningLimit: 1300,
  },
  worker: { format: 'es' },
  plugins: [sitePlugin({ contentDir: process.env.CONTENT_DIR })],
})
