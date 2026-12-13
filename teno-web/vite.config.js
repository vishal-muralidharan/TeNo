import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  build: {
    rolldownOptions: {
      output: {
        // Split the vendor code out of the app chunk, so no chunk is over 500 kB and the libraries stay cached
        // between deploys. A module goes to the first group that matches it.
        codeSplitting: {
          groups: [
            { name: 'firebase-firestore', test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore)[\\/]/ },
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },

  // ── Vitest configuration ─────────────────────────────────────────────────
  test: {
    // Use jsdom so React components can render against a real DOM API surface.
    environment: 'jsdom',

    // Run the setup file before every test suite.
    // This file configures @testing-library/jest-dom matchers, localStorage
    // stubs, window.matchMedia stubs, and Firebase mocks.
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.{test,spec}.{js,jsx}'],
    // The rules tests need the Firestore emulator. Run them with npm run test:rules.
    exclude: ['**/node_modules/**', 'tests/firebase/**'],

    // Expose vi, describe, it, expect, etc. globally (no explicit import needed).
    globals: true,

    // Coverage via V8 — run with: npm test -- --coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: ['src/**/*.{js,jsx}', 'api/**/*.js'],
      exclude: [
        'src/main.jsx',        // entry-point boilerplate
        'src/index.css',
        '**/node_modules/**',
      ],
      thresholds: {
        lines:      100,
        functions:  100,
        branches:   100,
        statements: 100,
      },
    },
  },
})

