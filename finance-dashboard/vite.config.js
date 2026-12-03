import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/accounts': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/api/transactions': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/api/agent': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})