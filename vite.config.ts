import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { preloadPlugin } from './scripts/preload-plugin.ts'
import { seoPages } from './scripts/seo-plugin.ts'

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/outsmart-poker/").
// Locally the app is served from the root.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    seoPages(),
    preloadPlugin(),
    VitePWA({
      // Ask before swapping in a new version, so a lesson is never reloaded mid-question.
      registerType: 'prompt',
      // The workbox glob below already precaches every icon, so don't add them twice.
      includeManifestIcons: false,
      manifest: {
        name: 'Outsmart · Poker math trainer',
        short_name: 'Outsmart',
        description:
          'Learn the math of No-Limit Hold’em: outs, pot odds, equity, EV and combinatorics, in short lessons.',
        lang: 'en',
        theme_color: '#0b0d10',
        background_color: '#0b0d10',
        display: 'standalone',
        // Relative to the manifest, so the app works under the GitHub Pages sub-path too.
        // Installed app opens straight into the course; the landing page is for the web.
        start_url: 'learn',
        scope: '.',
        categories: ['education', 'games'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Everything the app needs offline: the page chunks, the equity worker and the fonts.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // The share image is only for link previews; the app never shows it.
        globIgnores: ['og-image.png'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts', 'src/curriculum/**/*.ts', 'src/state/**/*.ts'],
      exclude: ['**/*.test.ts', '**/testing/**', '**/data/**'],
    },
  },
})
