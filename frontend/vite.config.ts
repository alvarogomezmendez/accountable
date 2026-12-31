import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import manifest from './package.json' with { type: 'json' }

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir: process.env.ACCOUNTABLE_CACHE ?? '../node_modules/.vite',
  server: {
    host: '127.0.0.1',
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  optimizeDeps: {
    // Prepared before the first page opens, so it never has to reload halfway.
    include: [
      ...Object.keys(manifest.dependencies).filter(name => !name.startsWith('@fontsource')),
      'react-dom/client',
      'react/jsx-dev-runtime',
      'react-router/dom',
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
    // A forgotten test.only would skip the other tests and still pass.
    allowOnly: false,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/api-types/**', 'src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/testing/**'],
      reporter: ['text'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
