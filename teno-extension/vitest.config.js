import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

// Merged with vite.config.js, so the firebase dedupe applies to the tests too.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.jsx'],
    },
  }),
)
