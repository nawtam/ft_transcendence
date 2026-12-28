import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/game': {
        target: 'http://localhost:3001',
        // false : le service compare l'origine de la page au nom du site.
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api\/game/, ''),
        ws: true,
      },
      '/api/auth': {
      target: 'http://localhost:8000',
      changeOrigin: false,
      rewrite: (path) => path.replace(/^\/api\/auth/, '/auth'),
      },
    },
  },
});