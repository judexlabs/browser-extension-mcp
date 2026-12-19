import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    format: ['esm'],
    target: 'es2023',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    dts: true,
  },
});
