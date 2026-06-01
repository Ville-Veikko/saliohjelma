import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const BASE = '/saliohjelma/'

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Yksi totuuslähde manifestille (korvaa public/manifest.json)
      manifest: {
        name: 'Saliohjelma',
        short_name: 'Saliohjelma',
        description: 'Henkilökohtainen salitreenin kirjaussovellus',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: '#0f0f0f',
        theme_color: '#0f0f0f',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // App-shell precache (JS/CSS/HTML + pienet ikonit)
        globPatterns: ['**/*.{js,css,html,woff2}', 'favicon.png', 'icon-192-v2.png'],
        // Isot ikonit (512, apple-touch) haetaan asennettaessa — ei precacheen (iOS-budjetti)
        globIgnores: ['**/icon-512-v2.png', '**/apple-touch-icon.png'],
        navigateFallback: `${BASE}index.html`,
        runtimeCaching: [
          {
            // Staattinen ohjelma + historia: heti cachesta, päivittyy taustalla
            urlPattern: ({ url }) => /\/(program|history|workout-history)\.json$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'saliohjelma-data' },
          },
          {
            // Apps Script GET-haut (?meso=, ?action=): tuore kun verkkoa on,
            // muuten viimeksi haettu. Tallennus (?data=) on POST-tyylinen window.open
            // eikä mene tämän läpi; Workbox cachettaa vain GET.
            urlPattern: ({ url }) => url.hostname === 'script.google.com',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'saliohjelma-sheets',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
