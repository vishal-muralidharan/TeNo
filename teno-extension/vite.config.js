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
})
