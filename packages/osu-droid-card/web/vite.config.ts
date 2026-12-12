import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: __dirname,
  base: process.env.BASE_PATH,
  publicDir: resolve(__dirname, '../assets'),
  resolve: {
    alias: {
      // The card does not analyze replays in the browser, and the replay
      // analyzer depends on Node.js-only modules.
      '@rian8337/osu-droid-replay-analyzer': resolve(__dirname, 'src/shims/replay-analyzer.ts'),
    },
  },
  optimizeDeps: {
    include: [
      '@floemia/osu-droid-api',
      '@floemia/osu-droid-base',
      '@floemia/osu-droid-rx-api',
      '@floemia/osu-droid-rx-tools',
      '@floemia/osu-droid-tools',
      '@rian8337/osu-base',
    ],
  },
  build: {
    outDir: resolve(__dirname, '../dist-web'),
    emptyOutDir: true,
    commonjsOptions: {
      // The workspace packages are linked into node_modules and are therefore
      // resolved to their real paths, outside of `node_modules`. They are
      // published as CommonJS, so Rollup needs to transform them explicitly.
      include: [/node_modules/, /[\\/]packages[\\/]osu-droid-(api|base|rx-api|rx-tools|tools)[\\/]/],
    },
  },
});
