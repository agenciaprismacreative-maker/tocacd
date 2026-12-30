import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // registra o service worker (app abre sem internet e toca as pastas baixadas)
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'splash/*.png'],
      manifest: {
        name: 'Player JR Atualização',
        short_name: 'JR Player',
        description: 'Ouça sua atualização de pendrive direto no celular.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'any',
        background_color: '#07090B',
        theme_color: '#07090B',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell no precache. Músicas e capas NÃO passam pelo service worker (no iPhone isso travava
        // a música em segundo plano e quebrava capas). Músicas baixadas são lidas direto pelo app.
        globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icons/*.png'],
        // LP e páginas legais fora do precache: sempre da rede, sem versão antiga presa no SW
        globIgnores: ['atualizacao/**', 'termos/**', 'privacidade/**', 'render/**', 'comprar-app/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/atualizacao(\/|$)/, /^\/termos(\/|$)/, /^\/privacidade(\/|$)/, /^\/comprar-app(\/|$)/],
        cleanupOutdatedCaches: true,
        // versão nova assume na hora (sem ficar preso em versão antiga)
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Lista do acervo: rede primeiro; sem sinal usa a última cópia
            urlPattern: ({ url }) => url.pathname.endsWith('/manifest.json') && !url.pathname.endsWith('.webmanifest'),
            handler: 'NetworkFirst',
            options: { cacheName: 'acervo', networkTimeoutSeconds: 6, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Capas: imagens vindas do Drive. A URL é igual à do áudio, por isso
            // filtramos pelo destino da requisição (image), nunca por audio/media.
            urlPattern: ({ request, url }) =>
              request.destination === 'image' && url.hostname.endsWith('googleapis.com'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'capas',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
    {
      // a janela de compra não instala o app: quem só está comprando não baixa o Player inteiro
      name: 'compra-sem-service-worker',
      enforce: 'post',
      transformIndexHtml: {
        order: 'post',
        handler: (html, ctx) => (ctx.path.includes('comprar-app') ? html.replace(/<script id="vite-plugin-pwa[^>]*><\/script>/, '') : html),
      },
    },
  ],
  build: {
    target: 'es2021',
    rollupOptions: {
      // app na raiz e a janela de compra usada pela página de venda
      input: { main: 'index.html', comprar: 'comprar-app/index.html' },
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          data: ['@tanstack/react-query', 'dexie', 'zustand'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'],
  },
});
