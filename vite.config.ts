import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// `npm run dev:local` points /api at the local Worker; otherwise the old local Python backend.
const apiTarget = process.env.FORMEASE_PROXY_TARGET || 'http://127.0.0.1:8000'

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  // Prepared at start-up so the first PDF download never fails while Vite is still bundling it.
  optimizeDeps: { include: ['jspdf', '@capacitor/filesystem', '@capacitor/share'] },
  server: {
    host: true,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
