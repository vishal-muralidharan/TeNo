import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // src/lib links to teno-web/src/lib, whose files would load firebase from teno-web/node_modules. That bundled a
    // second copy of the SDK and a second Firebase app. Dedupe loads 1 copy, from this folder, for every file.
    dedupe: ['firebase'],
  },
})
