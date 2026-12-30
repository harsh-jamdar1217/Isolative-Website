import { loadEnv } from 'vite';
import { checkPublication, readPublicCatalog } from './catalog.mjs';

const env = loadEnv('staging', process.cwd());
try {
  const result = await readPublicCatalog(env, { inspect: true });
  console.log('Public catalog in the staging project');
  console.table(result.counts);
  if (env.VITE_STAFF_PORTAL === 'true') console.log(result.profile ? 'Company profile saved.' : 'Using default company details.');
  else console.log('Staff portal disabled. Using bundled company details.');
  if (env.VITE_MANAGED_CONTENT !== 'true') console.warn('Website library uses bundled records.');
  checkPublication(result);
  console.log('Catalog checks passed. Confirm contact details and permissions before publishing.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
