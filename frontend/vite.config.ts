import { checkFormSettings } from './scripts/forms.mjs';
import { resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode, command }) => {
  // A local design review must work even with an empty hosted catalog or stale shell settings.
  const review = command === 'serve' && mode === 'review';
  const demo = mode === 'pc-demo';
  if (demo && command !== 'build') throw new Error('Use npm run demo for the PC demo.');
  const env: Record<string, string> = review || demo ? {} : loadEnv(mode, process.cwd());
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '') || '';
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || '';
  if (
    (url || key) && (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))
  ) {
    throw new Error(
      'Provide an HTTPS Supabase project URL and an sb_publishable_ key together, or leave both empty.',
    );
  }
  checkFormSettings(env);
  if (env.VITE_MANAGED_CONTENT === 'true' && (!url || env.VITE_STAFF_PORTAL !== 'true')) {
    throw new Error('Managed content needs a hosted catalog and staff portal.');
  }
  if (env.VITE_STAFF_PORTAL === 'true' && !url) throw new Error('Staff access requires the hosted catalog.');
  for (const flag of ['VITE_STAFF_PORTAL', 'VITE_MANAGED_CONTENT', 'VITE_TEST_FORMS']) {
    if (env[flag] && !['true', 'false'].includes(env[flag])) throw new Error(flag + ' must be true or false.');
  }
  const rehearsal = review || (command === 'serve' && mode === 'staging' && env.VITE_TEST_FORMS !== 'false');
  if (rehearsal && env.VITE_TURNSTILE_SITE_KEY) {
    throw new Error('Remove the live Turnstile key before testing forms.');
  }
  const seed = JSON.parse(readFileSync('src/data/site.json', 'utf8'));
  const icons = [...new Set(seed.SERVICES_LIST.map((item: { iconName: string }) => item.iconName))].sort();
  // Cloud builds should never ship sample entries in their JavaScript.
  const collections = ['SERVICES_LIST', 'CAREER_OPENINGS'];
  if (demo || env.VITE_MANAGED_CONTENT === 'true') {
    collections.push('PROJECTS_LIST', 'CLIENTS_LIST', 'EQUIPMENT_LIST', 'INDUSTRIES_LIST');
  }
  return {
    ...(review || demo ? { envPrefix: [] } : {}),
    ...(demo ? { build: { outDir: 'node_modules/.pc-demo', emptyOutDir: true } } : {}),
    plugins: [react(), tailwindcss(), {
      name: 'omit-bundled-catalog',
      enforce: 'pre',
      transform(code, id) {
        if (rehearsal || (!demo && !url) || !id.replaceAll('\\', '/').endsWith('/src/data/site.json')) return;
        const data = JSON.parse(code);
        for (const key of collections) data[key] = [];
        if (env.VITE_MANAGED_CONTENT === 'true') {
          // The sample logo text is stored separately from the client records.
          const labels = data.PAGE_TEXT.ClientsSection;
          data.PAGE_TEXT.ClientsSection = Object.fromEntries(
            ['Serving_premier_utilities_energy_developers', 'Paused', 'carousel',
              'Slide_to_previous_logo', 'Slide_to_next_logo'].map(key => [key, labels[key]])
          );
        }
        return { code: JSON.stringify(data), map: null };
      },
    }],
    define: {
      __TEST_FORMS__: rehearsal || demo,
      ...(demo ? {
        'import.meta.env.VITE_MANAGED_CONTENT': JSON.stringify('true'),
        'import.meta.env.VITE_STAFF_PORTAL': JSON.stringify('true'),
      } : {}),
      __SERVICE_ICONS__: JSON.stringify(icons),
      __SWITCHGEAR_GROUPS__: JSON.stringify([...new Set(seed.SERVICES_LIST
        .filter((item: { category: string }) => item.category === 'switchgear')
        .map((item: { categoryLabel: string }) => item.categoryLabel))]),
      __SERVICE_IMAGES__: JSON.stringify(
        ['images', 'aistudio'].flatMap((folder) =>
          readdirSync('public/assets/' + folder).filter((name) => /^[\w.-]+\.webp$/i.test(name)).map((name) =>
            '/assets/' + folder + '/' + name
          )
        ),
      ),
      __CATALOG__: JSON.stringify(demo ? { url: '', key: 'demo' } : url ? { url, key } : null),
    },
    server: {
      host: '127.0.0.1',
      port: 3000,
      ...(rehearsal ? { fs: { allow: [process.cwd(), resolve('../supabase/functions/submit/handler.ts')] } } : {}),
    },
    preview: { host: '127.0.0.1', port: 3000 },
  };
});
