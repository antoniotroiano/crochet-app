import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { cspPlugin } from './scripts/csp.ts'

// base './' funktioniert auf GitHub Pages unabhängig vom Repo-Namen
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    cspPlugin(loadEnv(mode, process.cwd(), 'VITE_').VITE_FIREBASE_AUTH_DOMAIN?.trim() || undefined),
    tailwindcss(),
    VitePWA({
      // Service Worker aktualisiert sich selbst; der Hinweis „Neue Version verfügbar“ kommt aus
      // src/pwa/PwaUpdateNotice.tsx (daher keine automatische Registrierung durch das Plugin).
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Maschenwerk – Häkelanleitungen',
        short_name: 'Maschenwerk',
        description: 'Häkelanleitungen speichern, bearbeiten und Reihe für Reihe abarbeiten.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#4a6b41',
        background_color: '#faf6ef',
        icons: [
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
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Große Fremdbibliotheken in eigene Chunks: ändert sich nur die App, bleiben sie beim Update im Cache.
        codeSplitting: {
          groups: [
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    // jsdom nur einmal je Worker anlegen (Isolation je Datei bleibt): Laufzeit ca. 3,4 s → 2,1 s
    pool: 'vmThreads',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    exclude: ['**/node_modules/**', 'rules-tests/**'],
  },
}))
