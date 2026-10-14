import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function requireEnv(env: Record<string, string>, key: string): string {
  const value = env[key]
  if (!value) {
    throw new Error(`Missing ${key}. Copy .env.example to .env`)
  }
  return value
}

function toProxyPath(apiUrl: string): string {
  const pathname = new URL(apiUrl, 'http://vite.invalid').pathname
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const apiUrl = requireEnv(env, 'VITE_API_URL')

  const apiProxy = apiUrl.startsWith('/')
    ? {
        [toProxyPath(apiUrl)]: {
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
