import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// GitHub Actions sets this to /<repository-name>/. Local development uses /.
export default defineConfig({
    plugins: [react()],
    base: process.env.VITE_BASE_PATH || '/',
});
