import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      'auth.js': path.resolve(__dirname, './src/routes/auth.ts'),
      'jobs.js': path.resolve(__dirname, './src/routes/jobs.ts'),
      'queues.js': path.resolve(__dirname, './src/routes/queues.ts'),
      'projects.js': path.resolve(__dirname, './src/routes/projects.js'),
    },
  },
})
