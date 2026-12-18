import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/breachradar-au/',
  plugins: [react(), tailwindcss()],
  test: { include: ['tests/**/*.test.{ts,mjs}'] },
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'catalogue', test: /data\/catalogue\.json/ },
            { name: 'reviewed', test: /data\/(history|recent)\.json/ },
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'charts', test: /node_modules\/(recharts|d3-|victory-vendor|es-toolkit)/ },
          ],
        },
      },
    },
  },
})
