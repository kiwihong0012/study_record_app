import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: '면학기록부',
        short_name: '면학기록부',
        description: '면학 시간 학생 이동 기록 관리 시스템',
        theme_color: '#1e40af',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'any',
        start_url: '/study_record_app/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: []
      }
    })
  ],
  base: '/study_record_app/',
  build: {
    outDir: 'docs',
    rollupOptions: {
      output: {
        manualChunks: {
          xlsx: ['xlsx'],
          dexie: ['dexie'],
          react: ['react', 'react-dom'],
        }
      }
    }
  }
})
