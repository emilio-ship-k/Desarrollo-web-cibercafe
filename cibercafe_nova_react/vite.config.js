import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // El navegador llama a /api en el mismo origen (5173) y Vite lo reenvía al backend
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
