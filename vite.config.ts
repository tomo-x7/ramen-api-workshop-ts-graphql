import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const { PORT = '3000' } = loadEnv(mode, projectRoot, 'PORT')
  return {
    root: fileURLToPath(new URL('./src/dashboard', import.meta.url)),
    envDir: projectRoot,
    tsconfig: fileURLToPath(new URL('./tsconfig.client.json', import.meta.url)),
    base: '/dashboard/',
    plugins: [react()],
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      proxy: {
        '^/(?!dashboard(?:/|\\?|$))': `http://localhost:${PORT}`,
      },
    },
  }
})
