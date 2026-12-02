import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    // Permite abrir o app pelo túnel do ngrok (npm run tunnel no Backend),
    // necessário para o callback do OAuth do Mercado Livre em desenvolvimento.
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app'],
    // Em desenvolvimento, /api é repassado para o api-gateway. Assim o front e a
    // API ficam na mesma origem: o cookie do refresh token funciona sem CORS.
    proxy: {
      '/api': 'http://localhost:3000',
      // Imagens dos produtos: armazenamento S3 local (SeaweedFS do docker-compose).
      // Envio e exibição passam pela mesma origem do app (funciona também pelo ngrok).
      '/storage': {
        target: 'http://localhost:8333',
        rewrite: (path) => path.replace(/^\/storage/, ''),
      },
    },
  },
})
