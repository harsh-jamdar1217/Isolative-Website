// Never replace a deployable build with the reserved-domain staging rehearsal.
export const rehearsalDir = 'node_modules/.hosted-preview';
export const output = process.argv.includes('--rehearse') ? rehearsalDir : 'dist';

export function checkDeploymentOrigin(value) {
  const origin = value?.trim() || '';
  if (!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/?$/i.test(origin) ||
      /\.(?:example|invalid|test|local|localhost)\/?$/i.test(origin) ||
      /(?:\/\/|\.)example\.(?:com|net|org)\/?$/i.test(origin)) {
    throw new Error('VITE_SITE_URL must be a public HTTPS domain without a path. Use npm run test:hosted for a rehearsal.');
  }
}
