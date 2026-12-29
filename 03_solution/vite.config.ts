import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { fs: { allow: ['..'] } }, // dev only: dataset JSON in ../02_inputs
  build: { outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 2000 },
});
