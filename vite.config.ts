/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { SECURITY_HEADERS } from './security-headers.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em pacotes próprios: mudam pouco, então o navegador
        // as mantém em cache quando sai uma versão nova do sistema. Cada tela
        // do painel já vira um pacote separado (lazy nas rotas do App.tsx).
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
            {
              name: 'ui',
              test: /node_modules[\\/](radix-ui|@radix-ui|cmdk|sonner|lucide-react|next-themes)[\\/]/,
            },
            { name: 'forms', test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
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
  // Build de produção (npm run build && npm run preview): mesmos repasses do
  // dev e os cabeçalhos de segurança que a hospedagem deve repetir.
  preview: {
    headers: SECURITY_HEADERS,
  },
  test: {
    // e2e/ é do Playwright (npm run e2e), não do Vitest.
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
})
