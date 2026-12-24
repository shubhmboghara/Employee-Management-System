import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "motion", test: /node_modules\/(framer-motion|motion-dom|motion-utils)\// },
          ],
        },
      },
    },
  },
  server: { port: 3001, strictPort: true },
})
