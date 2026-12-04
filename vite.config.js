
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'

export default defineConfig({
  // Chemins absolus : avec './', une URL profonde ouverte directement
  // (/talent/:id, /manager/...) chargeait /talent/assets/... et la page restait blanche.
  // Capacitor sert l'application à la racine, '/' convient aussi à Android.
  base: '/',
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,
    port: 5173,
  },
})