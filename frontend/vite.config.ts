import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    // Everything goes through the API gateway (backend/services/gateway, port 8000).
    proxy: {
      "/v1": { target: "http://127.0.0.1:8000", changeOrigin: false },
      "/widget.js": { target: "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
})
