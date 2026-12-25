import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En desarrollo (npm run dev / start.bat) Vite hace de "gateway":
// cada prefijo se envía al mismo servicio que en Docker (gateway/nginx.conf).
// El orden importa: los prefijos más específicos van primero.
const laravel = 'http://127.0.0.1:8000'

// Tailwind se compila en el build (tailwind.config.js + postcss.config.js) y se importa
// antes que los estilos propios en src/main.jsx, así el orden es el mismo en desarrollo y en Docker.

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/auth': { target: 'http://127.0.0.1:3009', changeOrigin: true },
      '/api/reportes': { target: 'http://127.0.0.1:5001', changeOrigin: true },
      '/api/acceso': { target: 'http://127.0.0.1:3007', changeOrigin: true },
      '/api/calculadora': { target: 'http://127.0.0.1:3000', changeOrigin: true },
      '/api/notificaciones': { target: 'http://127.0.0.1:3005', changeOrigin: true },
      '/api/ms-rutinas': { target: 'http://127.0.0.1:3008', changeOrigin: true },
      '/socket.io': { target: 'http://127.0.0.1:3006', changeOrigin: true, ws: true },
      '/storage': { target: laravel, changeOrigin: true },
      '/api': { target: laravel, changeOrigin: true, secure: false },
    },
  },
})
