import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // 部署到 GitHub Pages 时，将此改为 '/你的仓库名/'
  // 例如：base: '/recipes-app/'
  base: '/recipes-app/',
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        name: '私房菜谱',
        short_name: '菜谱',
        description: '个人菜谱手机查阅工具',
        theme_color: '#E8634B',
        background_color: '#FAF8F5',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        // 只预缓存应用壳和索引，避免一次下载全部封面导致手机迟迟用不了新版本
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: /\/recipes\/.*\.mp4$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'recipes-video-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 30 * 24 * 60 * 60 },
              rangeRequests: true,
            },
          },
          {
            urlPattern: /\/recipes\/.*\.(?:md|jpg|jpeg|webp|png)$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'recipes-cache',
              expiration: { maxEntries: 200 },
            },
          },
        ],
      },
    }),
  ],
})
