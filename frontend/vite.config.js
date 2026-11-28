import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// The frontend calls the API at /api, on its own origin: no machine-specific
// URL in the code. In development, this proxy forwards /api to the backend
// (VITE_API_PROXY, http://localhost:8100 by default); in Docker, nginx does.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5273,
      proxy: {
        '/api': { target: env.VITE_API_PROXY || 'http://localhost:8100' },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
    },
  };
});
