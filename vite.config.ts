import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API = process.env.API_ORIGIN ?? 'http://localhost:3001'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@shared': '/shared', '@': '/src' } },
  // the WebP encoder loads its .wasm next to itself — don't pre-bundle it
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  server: {
    port: 5173,
    proxy: {
      '/api': API,
      '/uploads': API,
      '/socket.io': { target: API, ws: true },
    },
  },
  build: {
    // the 3D engine is one lazy chunk loaded only by /tree
    chunkSizeWarningLimit: 1600,
  },
})
