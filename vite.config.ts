import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { portfolioAdminPlugin } from './vite-admin-plugin';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), portfolioAdminPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
