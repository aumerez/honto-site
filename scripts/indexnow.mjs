// IndexNow: tells participating search engines which canonical pages changed in a production deployment.
// Run by .github/workflows/indexnow.yml. The key is public by design; search engines read it at KEY_URL.
//
//   node scripts/indexnow.mjs fingerprint <base-url> <out.json> [--sitemap-optional]   hash each sitemap page served at base-url
//   node scripts/indexnow.mjs changed <old.json> <new.json>       print pages added, changed or removed
//   node scripts/indexnow.mjs submit [--dry-run] <url>...         notify IndexNow about these pages
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://honto.ai';
const KEY = 'a83241dd419091d265e05c2d6f3c7f33';
const KEY_URL = `${SITE}/${KEY}.txt`;
// The two overrides exist for rehearsals against local stand-ins; production uses the defaults.
const ENDPOINT = process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow';
const KEY_CHECK_URL = process.env.INDEXNOW_KEY_CHECK_URL || KEY_URL;

/** What a visitor or a search engine reads on a page: head metadata, social-card tags, structured data, visible text, link targets and image descriptions. Build hashes and scripts are left out. */
function content(html) {
  const pick = (re) => (html.match(re)?.[1] ?? '').trim();
  const body = html.slice(html.indexOf('<body'));
  // Attributes of every <name ...> tag in the given markup, in document order.
  const tags = (name, markup) => [...markup.matchAll(new RegExp(`<${name}\\s[^>]*>`, 'g'))].map((tag) => Object.fromEntries([...tag[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])));
  const social = tags('meta', html).filter((m) => /^(og|article):/.test(m.property ?? '') || /^twitter:/.test(m.name ?? ''));
  return [
    pick(/<title>([^<]*)<\/title>/),
    pick(/<meta name="description" content="([^"]*)"/),
    pick(/<link rel="canonical" href="([^"]*)"/),
    pick(/<meta name="robots" content="([^"]*)"/),
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n'),
    social.map((m) => `${m.property ?? m.name}=${m.content ?? ''}`).join('\n'),
    tags('a', body).map((a) => a.href ?? '').join('\n'),
    tags('img', body).map((img) => img.alt ?? '').join('\n'),
    body.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  ].join('\n');
}

/** Sitemap pages of the build served at base, keyed by canonical URL. Only pages on the canonical origin count. */
/** A missing sitemap is tolerated only where the caller says so: a revision from before the sitemap has no announced pages. */
async function fingerprint(base, sitemapOptional) {
  const sitemap = await fetch(`${base}/sitemap.xml`);
  if (!sitemap.ok && sitemapOptional) return {};
  if (!sitemap.ok) throw new Error(`sitemap returned ${sitemap.status} from ${base}`);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]).filter((u) => u === SITE || u.startsWith(`${SITE}/`));
  const pages = {};
  for (const url of urls) {
    const res = await fetch(base + (url.slice(SITE.length) || '/'));
    if (!res.ok) throw new Error(`${url} returned ${res.status} from ${base}`);
    pages[url] = createHash('sha256').update(content(await res.text())).digest('hex');
  }
  return pages;
}

const changed = (before, after) => [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((url) => before[url] !== after[url]).sort();

async function submit(urls, dryRun) {
  if (urls.some((u) => u !== SITE && !u.startsWith(`${SITE}/`))) throw new Error('refusing a URL outside the canonical origin');
  if (!urls.length) return console.log('No pages changed; nothing sent.');
  if (dryRun) return console.log(`Dry run; would notify IndexNow about:\n${urls.join('\n')}`);
  const key = await fetch(KEY_CHECK_URL);
  if (!key.ok || (await key.text()).trim() !== KEY) throw new Error(`key file not served at ${KEY_CHECK_URL}; nothing sent`);
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: KEY_URL, urlList: urls }),
  });
  if (res.status !== 200 && res.status !== 202) throw new Error(`IndexNow answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  console.log(`IndexNow answered ${res.status} for:\n${urls.join('\n')}`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'fingerprint') writeFileSync(args[1], JSON.stringify(await fingerprint(args[0].replace(/\/$/, ''), args.includes('--sitemap-optional')), null, 1));
  else if (command === 'changed') console.log(changed(JSON.parse(readFileSync(args[0], 'utf8')), JSON.parse(readFileSync(args[1], 'utf8'))).join('\n'));
  else if (command === 'submit') {
    // URLs may arrive as separate arguments or as one newline-separated argument, depending on the calling shell.
    const urls = args.filter((a) => a !== '--dry-run').flatMap((a) => a.split(/\s+/)).filter(Boolean);
    await submit(urls, args.includes('--dry-run'));
  }
  else throw new Error('usage: indexnow.mjs fingerprint|changed|submit');
} catch (error) {
  console.error(`IndexNow: ${error.message}`);
  process.exit(1);
}
