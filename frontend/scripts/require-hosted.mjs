import { readFile } from 'node:fs/promises';
import { loadEnv } from 'vite';
import { checkPublication, readPublicCatalog } from './catalog.mjs';
import { checkHostedSettings, checkFirstLaunch } from './first-launch.mjs';

const env = loadEnv('production', process.cwd());
const firstLaunch = process.argv.includes('--first-launch');
try {
  checkHostedSettings(env, { firstLaunch, rehearse: process.argv.includes('--rehearse') });
  if (process.argv.includes('--check-catalog')) {
    const data = await readPublicCatalog(env, { inspect: true });
    checkPublication(data);
    if (firstLaunch) checkFirstLaunch(data, JSON.parse(await readFile('src/data/site.json', 'utf8')));
  }
  console.log('Hosted settings verified. Delivery mode is ' + (env.VITE_LIVE_FORMS === 'true' ? 'live forms.' : 'email drafts.'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
