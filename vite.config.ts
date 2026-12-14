import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// Use the HTTPS edge policy in production preview too, without sending HSTS over local HTTP.
const edgeHeaders = readFileSync(new URL('./deploy/https-security-headers.conf', import.meta.url), 'utf8')
const csp = /^add_header Content-Security-Policy "([^"]+)" always;$/m.exec(edgeHeaders)?.[1]
if (!csp) throw new Error('The frontend deployment CSP is missing.')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_')
  const proxy = { '/api': {
    target: env.API_PROXY_TARGET || 'http://127.0.0.1:5000',
    changeOrigin: false,
  } }
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy, headers: { 'Content-Security-Policy': csp } },
  }
})
