import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';

const ZEROTIER_IP = '10.74.106.77';

export default defineConfig(({ mode }) => {
  const isTauri = mode === 'tauri';

  return {
    base: isTauri ? '/' : '/construction-frontend/',
    plugins: [
      react(),
      ...(!isTauri
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              devOptions: {
                enabled: true,
              },
              manifest: {
                name: 'Расчет стоимости строительства',
                short_name: 'СтройРасчет',
                start_url: '/construction-frontend/',
                display: 'standalone',
                background_color: '#ffffff',
                theme_color: '#0468ff',
                orientation: 'portrait-primary',
                icons: [
                  {
                    src: 'logo192.png',
                    type: 'image/png',
                    sizes: '192x192',
                  },
                  {
                    src: 'logo512.png',
                    type: 'image/png',
                    sizes: '512x512',
                  },
                ],
              },
            }),
          ]
        : []),
    ],
    worker: {
      format: 'es',
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      watch: {
        ignored: ['**/src-tauri/**'],
      },
      ...(isTauri
        ? {}
        : {
            https: {
              key: fs.readFileSync(path.resolve(import.meta.dirname, 'cert.key')),
              cert: fs.readFileSync(path.resolve(import.meta.dirname, 'cert.crt')),
            },
          }),
      proxy: {
        '/api': {
          target: `http://${ZEROTIER_IP}:3000`,
          changeOrigin: true,
          secure: false,
        },
        '/construction-assets': {
          target: `http://${ZEROTIER_IP}:9000`,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});