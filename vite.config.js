import { defineConfig } from 'vite'
import sitePlugin from './build/plugin.js'

export default defineConfig({
  appType: 'mpa',
  build: {
    outDir: 'dist',
    assetsDir: '_app',
    emptyOutDir: true,
  },
  plugins: [sitePlugin()],
})
