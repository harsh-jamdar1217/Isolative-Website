import { loadEnv } from 'vite';
import { checkDeploymentOrigin } from './output.mjs';
import { verifyHost } from './verify-host.mjs';

try {
  const { VITE_SITE_URL } = loadEnv('production', process.cwd());
  checkDeploymentOrigin(VITE_SITE_URL);
  const count = await verifyHost(new URL(VITE_SITE_URL).origin, 'dist');
  console.log('Verified ' + count + ' indexed routes, admin, 404, HTTPS redirect, headers and public assets.');
} catch (error) {
  console.error('Deployment check failed. ' + error.message);
  process.exitCode = 1;
}
