import { checkFirstLaunch } from './first-launch.mjs';
import { checkPublication, readPublicCatalog } from './catalog.mjs';
import { directoryVisible } from '../src/data/publication.js';
import { pageSchema } from '../src/data/metadata.js';
import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises';
import { loadEnv } from 'vite';
import { output as out } from '../scripts/output.mjs';

const { SEO: pages, SERVICES_LIST, SITE_CONFIG } = JSON.parse(await readFile('src/data/site.json', 'utf8'));
const template = await readFile(`${out}/index.html`, 'utf8');
const env = loadEnv('production', process.cwd());
const url = env.VITE_SITE_URL?.trim();
if (url && !/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url)) {
  throw new Error('VITE_SITE_URL must be the HTTPS site origin without a path');
}
const origin = url ? new URL(url).origin : '';
if (process.argv.includes('--release') && !origin) throw new Error('Set VITE_SITE_URL to the public HTTPS origin for release.');
const assets=await readdir(`${out}/assets`);
const headingFont=assets.find(name=>name.startsWith('plus-jakarta-sans-latin-wght-') && name.endsWith('.woff2'));
// Only generate share metadata from the same public catalog the visitor sees.
let catalog = SERVICES_LIST;
let counts = {};
const catalogOrigin = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
const release = process.argv.includes('--release');
let company = SITE_CONFIG.companyName;
if (catalogOrigin) {
  const result = await readPublicCatalog(env, { inspect: release });
  if (release) checkPublication(result);
  if (process.argv.includes('--first-launch')) checkFirstLaunch(result, { SITE_CONFIG, SERVICES_LIST });
  company = result.profile?.company ?? company;
  catalog = result.catalog;
  counts = result.counts;
} else if (release) {
  console.warn('Static release uses bundled content. Confirm approval of all records before deployment.');
}
for (const {id, title, shortDescription} of catalog) {
  if (!/^[a-z0-9-]{1,100}$/.test(id)) throw new Error('Invalid service slug');
  pages['/services/' + id] = {title, description: shortDescription || title};
}
function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
pages['/admin'] = {title:'Staff portal',description:'Staff sign-in for Isolative Electricals.'};
const urls = [];
for (const [path, {title: name, description: summary}] of Object.entries(pages)) {
  const hidden = path === '/404' || path === '/admin' || !directoryVisible(path, counts);
  const description = escapeHtml(summary);
  const title = escapeHtml(name) + ' | Isolative Electricals';
  const canonical = origin + path;
  let html = template
    .replace(/<title>.*?<\/title>/, () => '<title>' + title + '</title>')
    .replace(/(<meta\s+(?:name|property)="(?:og:|twitter:)?description"\s+content=")[^"]*/g, (_, prefix) => prefix + description)
    .replace(/(<meta\s+(?:name|property)="(?:og:|twitter:)title" content=")[^"]*/g, (_, prefix) => prefix + title)
    .replace('rel="canonical" href="/"', 'rel="canonical" href="' + canonical + '"')
    .replace('property="og:url" content="/"', 'property="og:url" content="' + canonical + '"')
    .replaceAll('content="/share.jpg"', 'content="' + origin + '/share.jpg"');
  if (hidden || !origin) html = html.replace('index, follow', 'noindex, nofollow');
  else urls.push(canonical);
  const schema=hidden||!origin?'':JSON.stringify(pageSchema(origin,path,name,summary,company)).replaceAll('<','\\u003c');
  html=html.replace(/<script type="application\/ld\+json" id="page-schema">.*?<\/script>/,
    ()=>path==='/admin'?'':'<script type="application/ld+json" id="page-schema">'+(schema||'{}')+'</script>');
  if(headingFont)html=html.replace('</head>', '<link rel="preload" as="font" href="/assets/'+headingFont+'" type="font/woff2" crossorigin /></head>');
  if (path === '/') html = html.replace('</head>', '<link rel="preload" as="image" href="/assets/images/field-engineer.webp" /></head>');
  if (html.split('content="' + description + '"').length !== 4 || !html.includes('rel="canonical" href="' + canonical + '"')) {
    throw new Error('Missing route metadata for ' + path);
  }
  const dir = path === '/' ? out : out + path;
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/index.html', html);
}
await copyFile(`${out}/404/index.html`, `${out}/404.html`);
for (const [alias, target] of [['our-equipment', 'equipment'], ['industries-we-serve', 'industries']]) {
  await mkdir(`${out}/` + alias, { recursive: true });
  await copyFile(`${out}/` + target + '/index.html', `${out}/` + alias + '/index.html');
}
let robots = 'User-agent: *\nAllow: /\n';
if (origin) {
  robots += 'Sitemap: ' + origin + '/sitemap.xml\n';
  await writeFile(`${out}/sitemap.xml`, '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(loc => '<url><loc>' + loc + '</loc></url>').join('') + '</urlset>');
} else {
  console.warn('Preview build without sitemap. Set VITE_SITE_URL before public release.');
}
await writeFile(`${out}/robots.txt`, robots);
for (const family of ['public-sans', 'plus-jakarta-sans', 'jetbrains-mono']) {
  await copyFile('node_modules/@fontsource-variable/' + family + '/LICENSE', `${out}/` + family + '-LICENSE.txt');
}

if (origin) {
  const base = await readFile(`${out}/_headers`,'utf8');
  await writeFile(`${out}/_headers`,base.replace('/*\n','/*\n  Strict-Transport-Security: max-age=31536000\n'));
}
if (catalogOrigin) {
  const headers = await readFile(`${out}/_headers`, 'utf8');
  const challenge = env.VITE_TURNSTILE_SITE_KEY?.trim()
    ? " script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com;" : '';
  const images = env.VITE_MANAGED_CONTENT === 'true' ? headers.replace("img-src 'self' data:", "img-src 'self' data: blob: "+catalogOrigin+"/storage/v1/object/public/ie-public-media/") : headers;
  await writeFile(`${out}/_headers`, images.replace("default-src 'self';",
    "default-src 'self'; connect-src 'self' " + catalogOrigin + ";" + challenge));
}
