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
        // App shell no precache. Áudio só fica salvo quando o usuário toca em "Baixar" numa pasta.
        globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icons/*.png'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // versão nova assume na hora (sem ficar preso em versão antiga)
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Músicas baixadas para ouvir sem internet: o app grava em "musicas-offline" e aqui elas
            // são entregues do aparelho (com suporte a pular trechos). As que não foram baixadas vão pela rede
            // normalmente e não são guardadas (respostas parciais 206 não entram no cache).
            urlPattern: ({ request, url }) =>
              (request.destination === 'audio' || request.destination === 'video' || /\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(url.pathname)) &&
              (url.hostname.endsWith('.r2.dev') || url.hostname.endsWith('prismacreative.com.br')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'musicas-offline',
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              matchOptions: { ignoreVary: true },
            },
          },
          {
            // Lista do acervo: rede primeiro; sem sinal usa a última cópia
            urlPattern: ({ url }) => url.pathname.endsWith('/manifest.json') && !url.pathname.endsWith('.webmanifest'),
            handler: 'NetworkFirst',
            options: { cacheName: 'acervo', networkTimeoutSeconds: 6, cacheableResponse: { statuses: [200] } },
          },
          {
            // Capas do R2 (mesmo endereço das músicas): só imagens
            urlPattern: ({ request, url }) =>
              request.destination === 'image' && (url.hostname.endsWith('.r2.dev') || url.hostname.endsWith('prismacreative.com.br')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'capas-r2',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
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
  ],
  build: {
    target: 'es2021',
    rollupOptions: {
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
    include: ['src/**/*.test.ts'],
  },
});
