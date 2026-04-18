import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/stream':   'http://localhost:8000',
      '/decision': 'http://localhost:8000',
      '/simulate': 'http://localhost:8000',
      '/chat':     'http://localhost:8000',
    }
  }
})
