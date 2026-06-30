import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/WolfBoard/' : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        name: 'WolfBoard 狼人殺推理板',
        short_name: 'WolfBoard',
        description: '快速記錄、即時推理、出牌建議的狼人殺推理板',
        lang: 'zh-Hant',
        theme_color: '#0E0F13',
        background_color: '#0E0F13',
        display: 'standalone',
        orientation: 'portrait',
        // Relative so the installed PWA launches correctly under any base
        // (root domain OR a GitHub Pages subpath like /WolfBoard/).
        start_url: '.',
        icons: [
          { src: 'icon.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
  server: {
    host: true,
  },
})
