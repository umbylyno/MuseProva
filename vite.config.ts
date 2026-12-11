import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages: il sito viene servito da https://umbylyno.github.io/MuseProva/
export default defineConfig({
  base: '/MuseProva/',
  plugins: [react(), tailwindcss()],
})
