import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@server': fileURLToPath(new URL('./src/server', import.meta.url)),
      '@client': fileURLToPath(new URL('./src/client', import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        test: {
          name: 'validate',
          include: ['tests/validate/**/*.{test,spec}.ts'],
        },
      },
      {
        test: {
          name: 'client',
          include: ['tests/client/**/*.{test,spec}.ts'],
        },
      },
    ],
  },
})
