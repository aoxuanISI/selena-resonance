import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const outDir = path.resolve('dist-electron');
fs.mkdirSync(outDir, { recursive: true });

if (isProd) {
  for (const staleMap of ['main.cjs.map', 'preload.cjs.map']) {
    const p = path.join(outDir, staleMap);
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
}

await Promise.all([
  esbuild.build({
    entryPoints: ['electron/main.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: 'dist-electron/main.cjs',
    external: ['electron'],
    sourcemap: !isProd,
    minify: isProd,
  }),
  esbuild.build({
    entryPoints: ['electron/preload.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: 'dist-electron/preload.cjs',
    external: ['electron'],
    sourcemap: !isProd,
    minify: isProd,
  }),
]);

console.log(
  `[build-electron] Built dist-electron/main.cjs and preload.cjs (${isProd ? 'production, no sourcemaps' : 'dev'})`,
);
