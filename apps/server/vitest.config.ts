import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    env: {
      STORAGE: 'memory',
      NODE_ENV: 'test',
    },
  },
})
