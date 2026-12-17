import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const stable = new Set(['background', 'content', 'content-main'])

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: 'index.html',
        background: 'src/background.ts',
        content: 'src/content.ts',
        'content-main': 'src/content-main.ts',
      },
      output: {
        entryFileNames: (chunk) =>
          stable.has(chunk.name) ? '[name].js' : 'assets/[name]-[hash].js',
      },
    },
  },
})
