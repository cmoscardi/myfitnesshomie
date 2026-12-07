import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { foodLogPlugin } from './server/foodLogPlugin.ts'

// The repo root (one level up) holds by_day/ and profile.md.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export default defineConfig({
  plugins: [react(), tailwindcss(), foodLogPlugin(repoRoot)],
  server: { port: 5180 },
  preview: { port: 5180 },
})
