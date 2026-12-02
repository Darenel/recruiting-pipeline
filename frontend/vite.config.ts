import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['recharts'] },
  server: { port: 5175, strictPort: true, proxy: { '/api': 'http://localhost:8095' } },
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
});
