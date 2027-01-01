import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@bz/core': fileURLToPath(
        new URL('../../packages/core/src/index.ts', import.meta.url),
      ),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Bench3D is lazy-loaded only when the user selects 3D mode; its Babylon.js
    // chunk is intentionally large, so don't warn about that known case.
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        // Function form: matches the real module ids in the graph (the
        // object form misses react/jsx-runtime, whose CJS interop modules
        // would otherwise land in the charts chunk and drag all of chart.js
        // into the first paint).
        manualChunks(id: string) {
          const path = id.replace(/\\/g, '/')
          if (
            path.includes('/node_modules/react/') ||
            path.includes('/node_modules/react-dom/') ||
            path.includes('/node_modules/react-router') ||
            path.includes('/node_modules/scheduler/') ||
            path.includes('/jsx-runtime')
          ) {
            return 'react'
          }
          if (
            path.includes('/node_modules/chart.js/') ||
            path.includes('/node_modules/@kurkle/color/') ||
            path.includes('/node_modules/react-chartjs-2/')
          ) {
            return 'charts'
          }
          if (path.includes('/node_modules/konva/') || path.includes('/node_modules/react-konva/')) return 'konva'
          if (path.includes('/node_modules/i18next/') || path.includes('/node_modules/react-i18next/')) return 'i18n'
          return undefined
        },
      },
    },
  },
})
