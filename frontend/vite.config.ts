import { readdirSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '') || '';
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || '';
  if ((url || key) && (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))) {
    throw new Error('Provide an HTTPS Supabase project URL and an sb_publishable_ key together, or leave both empty.');
  }
  if (env.VITE_TURNSTILE_SITE_KEY?.trim() && !url) throw new Error('Online forms require the hosted catalog.');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      __SERVICE_IMAGES__: JSON.stringify(readdirSync('public/assets/images').filter(name=>/^[\w-]+\.webp$/i.test(name)).map(name=>'/assets/images/'+name)),
      __CATALOG__: JSON.stringify(url ? { url, key } : null) },
    server: { host: '127.0.0.1', port: 3000 },
    preview: { host: '127.0.0.1', port: 3000 },
  };
});
