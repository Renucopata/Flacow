import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { brandPlugin, manifest } from './scripts/brand-plugin.ts';

export default defineConfig({
  plugins: [
    brandPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: { ...manifest, icons: [...manifest.icons] },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        navigateFallbackDenylist: [/^\/api/],
      },
    }),
  ],
  server: {
    // Reachable from a phone on the same wifi
    host: true,
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
