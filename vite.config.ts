import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forward API calls to the BFF so the browser only talks to one origin.
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
})
