/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    // In development the API runs with `wrangler dev` (port 8787) in the other repo.
    proxy: { '/api': 'http://localhost:8787' },
  },
  test: { environment: 'jsdom', globals: false },
});
