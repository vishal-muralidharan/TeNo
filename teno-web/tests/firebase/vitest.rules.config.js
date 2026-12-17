import { defineConfig } from 'vite'

// Rules tests run against the Firestore emulator, in plain Node.
// Run them with: npm run test:rules (needs Java and the firebase CLI).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/firebase/rules*.test.js'],
    // Every file shares one emulator and clears it between tests.
    fileParallelism: false,
  },
})
