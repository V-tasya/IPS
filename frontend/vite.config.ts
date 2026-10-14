import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// An empty value is allowed: an empty VITE_API_URL means the API is on the same origin.
function requireEnv(env: Record<string, string>, key: string): string {
  const value = env[key]
  if (value === undefined) {
    throw new Error(`Missing ${key}. Copy .env.example to .env`)
  }
  return value.trim()
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const apiUrl = requireEnv(env, 'VITE_API_URL')

  // With the API on the same origin, the dev and preview servers forward /api, the WebSocket
  // included. A build needs no proxy.
  const apiProxy =
    command === 'serve' && apiUrl === ''
      ? {
          '/api': {
            target: requireEnv(env, 'API_PROXY_TARGET'),
            changeOrigin: true,
            ws: true
          }
        }
      : undefined

  return {
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true
      }),
      react(),
      tailwindcss()
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src')
      }
    },
    server: {
      proxy: apiProxy
    },
    preview: {
      proxy: apiProxy
    }
  }
})
