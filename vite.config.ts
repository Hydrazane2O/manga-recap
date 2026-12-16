/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Relative paths so the built site works on any host or sub-folder.
  base: './',
  plugins: [react(), tailwindcss()],
  test: { environment: 'node' },
})
