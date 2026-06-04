import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      // QR 랜딩 페이지는 Express에서 SSR 처리 — dev 서버에서도 라우팅 가능하도록 프록시
      '/qr':  { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
});
