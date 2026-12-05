import { defineConfig } from 'vite';
import legacy from '@vitejs/plugin-legacy';
import { resolve } from 'node:path';

// Two pages: index.html (phones) and tv.html (the big screen).
// Phones get code compiled for iOS 12+ / Android 7+ so older devices don't show a blank page.
// Every build gets an id. The server reports the id of the build it's serving, so a page
// can tell when it and the server are out of step (e.g. files updated but server not restarted).
const BUILD = String(Date.now());

export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  root: 'client',
  publicDir: resolve(__dirname, 'public'),
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    cssTarget: ['safari12', 'chrome61'],
    rollupOptions: { input: { index: resolve(__dirname, 'client/index.html'), tv: resolve(__dirname, 'client/tv.html') } },
  },
  plugins: [
    { name: 'build-id', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } },
    legacy({
      targets: ['defaults', 'ios >= 10', 'safari >= 10', 'android >= 5', 'chrome >= 49', 'samsung >= 5'],
      modernTargets: ['chrome >= 64', 'safari >= 12', 'ios >= 12', 'firefox >= 67', 'edge >= 79', 'samsung >= 9'],
      modernPolyfills: true,
    }),
  ],
  server: { proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true }, '/qr': 'http://localhost:3000' } },
});
