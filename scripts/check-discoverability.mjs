// Discoverability checks against a running build: npm run build && npm start, then npm run check:discoverability.
// BASE_URL selects the server (default http://localhost:3000). Exits 1 if any check fails.
import { readFileSync } from 'node:fs';
import http from 'node:http';

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SITE = 'https://honto.ai';
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const get = (path) => fetch(BASE + path, { redirect: 'manual' });
const html = async (path) => (await get(path)).text();
const canonical = (page) => page.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');
const count = (page, s) => page.split(s).length - 1;

// Canonicals, robots, sitemap, redirects, 404.
const pages = { '/': SITE, '/technical': `${SITE}/technical`, '/book': `${SITE}/book` };
const bodies = {};
for (const [path, want] of Object.entries(pages)) {
  bodies[path] = await html(path);
  check(canonical(bodies[path]) === want, `${path} canonical is ${want}`);
}
// Spanish and Portuguese questionnaires are localized versions of /book: translated, canonical to /book, no structured data of their own.
for (const [lang, title] of [['es', 'Agenda una demo — Honto'], ['pt', 'Agende uma demo — Honto']]) {
  const page = await html(`/book?lang=${lang}`);
  check(canonical(page) === `${SITE}/book` && !page.includes('hrefLang') && !page.includes('application/ld+json'), `/book?lang=${lang} names /book as canonical, with no hreflang or structured data`);
  check(page.includes(`<div lang="${lang}"`) && page.includes(`<title>${title}</title>`), `/book?lang=${lang} is served in its language with a translated title`);
}

const robots = await get('/robots.txt');
const robotsText = await robots.text();
check(robots.status === 200 && robotsText.includes(`Sitemap: ${SITE}/sitemap.xml`), 'robots.txt names the canonical sitemap');
check(/^Allow: \/$/m.test(robotsText) && robotsText.includes('Disallow: /admin') && robotsText.includes('Disallow: /api/'), 'robots.txt allows the site and excludes /admin and /api/');
check(count(robotsText.toLowerCase(), 'user-agent:') === 1, 'robots.txt has one rule group, for all crawlers');

const sitemap = await (await get('/sitemap.xml')).text();
const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]).sort();
const wantLocs = Object.values(pages).sort();
check(JSON.stringify(locs) === JSON.stringify(wantLocs), `sitemap lists exactly ${wantLocs.join(', ')}`);
check(!sitemap.includes('<lastmod>'), 'sitemap carries no modification dates');

for (const [path, status, to] of [
  ['/demo', 308, '/book'],
  ['/es/opportunity-map', 308, '/book?lang=es'],
  ['/en/honto-ops', 308, '/technical'],
  ['/case-studies/any', 307, '/'],
]) {
  const r = await get(path);
  check(r.status === status && new URL(r.headers.get('location'), BASE).href === new URL(to, BASE).href, `${path} redirects (${status}) to ${to}`);
}
check((await get('/no-such-page')).status === 404, 'a nonexistent page returns 404');
if (BASE.startsWith('http://')) {
  const res = await new Promise((done) => http.get(`${BASE}/technical`, { headers: { host: 'honto-site.vercel.app' } }, done));
  check(res.statusCode === 308 && res.headers.location === `${SITE}/technical`, 'honto-site.vercel.app redirects (308) to honto.ai');
}

// All use cases are in the initial HTML, once each.
const source = readFileSync(new URL('../lib/useCases.ts', import.meta.url), 'utf8');
const cases = [...source.matchAll(/\['([^']*)', '([^']*)', '([^']*)'\]/g)];
const markup = bodies['/'].replace(/<script[\s\S]*?<\/script>/g, '');
const missing = cases.filter(([, , title, desc]) => count(markup, esc(title)) !== 1 || count(markup, esc(desc)) !== 1);
check(cases.length === 39 && missing.length === 0, `all 39 use cases appear exactly once in the homepage HTML (${cases.length} found, ${missing.length} wrong)`);
const panels = markup.match(/<div[^>]*role="tabpanel"[^>]*>/g) || [];
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
check(panels.length === 6 && count(markup, 'role="tab"') === 6 && panels.filter((p) => / hidden=""/.test(p)).length === 5 && css.includes('.grid-auto[hidden] { display: none; }'), 'six tabs and six panels, five of them hidden');

check(!/Customer story|\[X\]%|\[Company\]/.test(bodies['/']), 'no customer-story placeholders in the homepage HTML');

// Private areas stay private.
check([401, 503].includes((await get('/admin')).status) && [401, 503].includes((await get('/api/admin/export')).status), '/admin and its export refuse access without a login');
check(!/admin|api\//.test(locs.join(' ')), 'no private URL in the sitemap');

// Structured data and icons.
for (const [path, want] of Object.entries(pages)) {
  const blocks = [...bodies[path].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const graph = blocks.length === 1 ? JSON.parse(blocks[0][1])['@graph'] : [];
  const by = (type) => graph.find((n) => n['@type'] === type);
  const ok =
    by('Organization')?.['@id'] === `${SITE}/#organization` &&
    by('WebSite')?.['@id'] === `${SITE}/#website` &&
    by('WebSite')?.publisher?.['@id'] === `${SITE}/#organization` &&
    by('WebPage')?.url === want &&
    by('WebPage')?.isPartOf?.['@id'] === `${SITE}/#website`;
  check(ok, `${path} has one linked Organization / WebSite / WebPage graph`);
}
// Hosts name the ICO format either way: image/x-icon (Next.js locally) or image/vnd.microsoft.icon (Vercel, the registered type).
for (const [path, ...types] of [
  ['/favicon.ico', 'image/x-icon', 'image/vnd.microsoft.icon'],
  ['/favicon.svg', 'image/svg+xml'],
  ['/favicon-96x96.png', 'image/png'],
  ['/apple-touch-icon.png', 'image/png'],
  ['/logo-512.png', 'image/png'],
]) {
  const r = await get(path);
  const served = (r.headers.get('content-type') || '').split(';')[0].trim();
  const linked = path === '/logo-512.png' || bodies['/'].includes(`href="${path}"`);
  check(r.status === 200 && types.includes(served) && linked, `${path} is served as ${types.join(' or ')} and referenced`);
}

// The IndexNow key file must be public, or search engines refuse the notices.
const key = readFileSync(new URL('./indexnow.mjs', import.meta.url), 'utf8').match(/const KEY = '([0-9a-f]{32})'/)[1];
const keyFile = await get(`/${key}.txt`);
check(keyFile.status === 200 && (await keyFile.text()).trim() === key && !sitemap.includes(key), 'the IndexNow key file is served and is not in the sitemap');

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nAll checks passed');
process.exit(failures.length ? 1 : 0);
