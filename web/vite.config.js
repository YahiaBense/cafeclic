import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'CaféClic',
        short_name: 'CaféClic',
        description: 'Commandez à la cafétéria de l\'école, récupérez sans attendre',
        lang: 'fr',
        theme_color: '#1f6f5c',
        background_color: '#ffffff',
        display: 'standalone',
      },
      workbox: {
        runtimeCaching: [
          { urlPattern: /\/api\/(produits|formules)/, handler: 'StaleWhileRevalidate', options: { cacheName: 'carte' } },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': process.env.API_URL || 'http://localhost:3000' },
  },
});
