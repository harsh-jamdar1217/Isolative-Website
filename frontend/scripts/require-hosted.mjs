import { loadEnv } from 'vite';

// Guard the managed deployment before Vite can substitute bundled records.
const env = loadEnv('production', process.cwd());
if (!env.VITE_SUPABASE_URL?.trim() || !env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    env.VITE_MANAGED_CONTENT !== 'true' || env.VITE_STAFF_PORTAL !== 'true') {
  throw new Error('Managed build requires Supabase settings, VITE_MANAGED_CONTENT=true and VITE_STAFF_PORTAL=true.');
}
