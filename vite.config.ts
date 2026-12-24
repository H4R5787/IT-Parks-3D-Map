import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const EAGER_PARK_JSON = new Set([
  'itpl.json',
  'manyata.json',
  'ecity.json',
  'hitec.json',
  'hinjewadi.json',
  'siruseri.json',
  'railways.json',
]);

function stableBucket(name: string, bucketCount: number): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % bucketCount;
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.endsWith('.json')) return undefined;
          if (normalized.includes('/src/data/campusMaps/')) {
            return 'campus-maps';
          }
          if (normalized.includes('/src/data/osmParks/')) {
            const filename = normalized.split('/').pop() ?? '';
            if (EAGER_PARK_JSON.has(filename)) return undefined;
            return `parks-batch-${stableBucket(filename, 6)}`;
          }
          return undefined;
        },
      },
    },
  },
});
