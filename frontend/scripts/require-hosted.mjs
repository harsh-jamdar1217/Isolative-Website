import { checkDeploymentOrigin } from './output.mjs';
import { checkFormSettings } from './forms.mjs';
import { loadEnv } from 'vite';

// Guard the managed deployment before Vite can substitute bundled records.
const env = loadEnv('production', process.cwd());
if (!env.VITE_SUPABASE_URL?.trim() || !env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    env.VITE_MANAGED_CONTENT !== 'true' || env.VITE_STAFF_PORTAL !== 'true') {
  throw new Error('Managed build requires Supabase settings, VITE_MANAGED_CONTENT=true and VITE_STAFF_PORTAL=true.');
}
if (!process.argv.includes('--rehearse')) checkDeploymentOrigin(env.VITE_SITE_URL);
if (env.VITE_TEST_FORMS === 'true') throw new Error('Disable VITE_TEST_FORMS for a managed deployment.');
checkFormSettings(env);
