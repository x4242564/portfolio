import { defineConfig } from "vite"

import react from "@vitejs/plugin-react"

import tailwindcss from "@tailwindcss/vite"

import path from "node:path"

import { cloudflare } from "@cloudflare/vite-plugin"

// Vite config: https://vitejs.dev/config/

export default defineConfig({
    plugins: [react(), tailwindcss(), cloudflare()],

    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },

    server: {
        port: parseInt(process.env.PORT || "8443"),
    },
})
