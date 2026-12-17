import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import { validateApiBaseUrl } from './src/services/apiBaseUrl.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const clientRoot = fileURLToPath(new URL('.', import.meta.url))
  const env = loadEnv(mode, clientRoot, 'VITE_')
  const apiBaseUrl = env.VITE_API_BASE_URL?.trim()

  if (mode === 'production' || apiBaseUrl) {
    validateApiBaseUrl(apiBaseUrl, { requireHttps: mode === 'production' })
  }

  return {
    plugins: [react()],
  }
})
