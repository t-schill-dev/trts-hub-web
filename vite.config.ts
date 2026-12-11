/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => ({
  plugins: [vue()],
  server: {
    port: 5173,
    // In development the API runs with `wrangler dev` in the other repo (DEV_API_URL in .env).
    proxy: { '/api': loadEnv(mode, '.', '').DEV_API_URL || 'http://localhost:8787' },
  },
  test: { environment: 'jsdom', globals: false },
}));
