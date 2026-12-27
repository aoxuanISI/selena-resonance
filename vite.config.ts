import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/three/') ||
            normalized.includes('/node_modules/@pixiv/three-vrm') ||
            normalized.includes('/node_modules/mmd-parser/')
          ) {
            return 'three-vendor';
          }
          return undefined;
        },
      },
    },
  },
  optimizeDeps: {
    include: ['three', '@pixiv/three-vrm', 'mmd-parser', 'jszip'],
  },
});
