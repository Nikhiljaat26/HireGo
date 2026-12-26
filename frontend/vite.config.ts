import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// On Windows, antivirus, OneDrive or a second dev server can lock files inside node_modules, which breaks Vite's
// dependency cache with "EBUSY: resource busy or locked". Keeping the cache outside the project avoids that.
export default defineConfig({
  plugins: [react()],
  cacheDir: join(tmpdir(), 'hirego-vite-cache'),
  server: { port: 5173 },
})
