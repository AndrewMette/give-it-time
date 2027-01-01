import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Hosted on GitHub Pages at https://andrewmette.github.io/give-it-time/, so every path starts with the repo name.
const base = '/give-it-time/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the user reloads from UpdatePrompt (or next opens the app).
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      workbox: {
        // Precache fonts too so the app works fully offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      manifest: {
        // Identifies the installed app; never change it, or browsers treat it as a different app.
        id: base,
        name: 'Give It Time',
        short_name: 'Give It Time',
        description: 'Track weight, calories eaten, and calories burned.',
        theme_color: '#2e7d32',
        // Matches the in-app splash screen so the OS launch screen blends into it.
        background_color: '#2e7d32',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        // Generated from public/favicon.svg by `npm run generate-pwa-assets`.
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Libraries in their own files, which only change when the library is upgraded, so an app update downloads
        // just the app's own code. The chart library only loads with Patterns, which is the only page that uses it.
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /[\\/]node_modules[\\/]react-router[\\/]/ },
            { name: 'mui', test: /[\\/]node_modules[\\/](@mui[\\/](?!x-)|@emotion[\\/]|@popperjs[\\/]|stylis|react-transition-group|react-is|clsx|prop-types|@babel[\\/]runtime)/ },
            // Last, so it only takes what the groups above didn't (it shares MUI with every other page).
            { name: 'charts', test: /[\\/]node_modules[\\/](@mui[\\/]x-|d3-|reselect|internmap|@base-ui[\\/]|use-sync-external-store|bezier-easing|flatqueue)/ },
          ],
        },
      },
    },
  },
})
