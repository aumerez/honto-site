// Google Search Console and Bing Webmaster Tools for honto.ai, through their official APIs only.
// Credentials stay outside the repository, in ~/.honto-site/search (see docs/search.md). Run from a
// maintainer's machine; nothing here runs in CI or on the website.
//
//   node scripts/search.mjs store-google <service-account.json>   keep the Google key, print the account address
//   node scripts/search.mjs store-bing                            keep the Bing API key (read from standard input)
//   node scripts/search.mjs google-token [dns|file]               print the ownership token Google wants published
//   node scripts/search.mjs google-verify [dns|file]              ask Google to verify ownership, then add the property
//   node scripts/search.mjs submit                                submit the sitemap to both services
//   node scripts/search.mjs status                                sitemap, indexing and traffic, from both services
import { createSign } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const HOST = 'honto.ai';
const SITE = `https://${HOST}`;
const SITEMAP = `${SITE}/sitemap.xml`;
const PAGES = [SITE, `${SITE}/technical`, `${SITE}/book`];
const DIR = join(homedir(), '.honto-site', 'search');
const file = (name) => join(DIR, name);
const enc = encodeURIComponent;

function store(name, text) {
  mkdirSync(DIR, { recursive: true, mode: 0o700 });
  chmodSync(DIR, 0o700);
  writeFileSync(file(name), text, { mode: 0o600 });
  chmodSync(file(name), 0o600);
}
function load(name) {
  if (!existsSync(file(name))) throw new Error(`${file(name)} is missing; see docs/search.md`);
  try {
    return JSON.parse(readFileSync(file(name), 'utf8'));
  } catch {
    throw new Error(`${file(name)} is not readable JSON; store it again`); // never echo the file's content
  }
}

// Google: a service account signs a short-lived request for exactly the scope one command needs.
const SCOPE = { read: 'https://www.googleapis.com/auth/webmasters.readonly', write: 'https://www.googleapis.com/auth/webmasters', verify: 'https://www.googleapis.com/auth/siteverification.verify_only' };
async function googleToken(scope) {
  const account = load('google.json');
  const now = Math.floor(Date.now() / 1000);
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: account.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 })}`;
  const assertion = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url')}`;
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  const body = await res.json();
  if (!res.ok) throw new Error(`Google refused the sign-in: ${body.error_description || body.error}`);
  return body.access_token;
}
async function google(scope, method, url, body) {
  const res = await fetch(url, { method, headers: { authorization: `Bearer ${await googleToken(scope)}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Google ${method} ${new URL(url).pathname}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}
// A Domain property (DNS record) covers every host and scheme; a URL-prefix property (file on the site) covers https://honto.ai/ only.
const ownership = (how) =>
  how === 'file'
    ? { property: `${SITE}/`, method: 'FILE', site: { type: 'SITE', identifier: `${SITE}/` } }
    : { property: `sc-domain:${HOST}`, method: 'DNS_TXT', site: { type: 'INET_DOMAIN', identifier: HOST } };
const property = () => (existsSync(file('property')) ? readFileSync(file('property'), 'utf8').trim() : `sc-domain:${HOST}`);
const GSC = 'https://www.googleapis.com/webmasters/v3/sites';

// Bing: one API key per Bing account.
async function bing(method, name, params, body) {
  const url = `https://ssl.bing.com/webmaster/api.svc/json/${name}?${new URLSearchParams({ ...params, apikey: load('bing.json').apikey })}`;
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json; charset=utf-8' }, body: body && JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Bing ${name}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text).d : null;
}

const show = (title, value) => console.log(`\n${title}\n${JSON.stringify(value, null, 1)}`);
/** Runs one service's part and reports its failure without hiding the other service's result. */
async function part(title, run) {
  try {
    show(title, await run());
  } catch (error) {
    console.log(`\n${title}\nFAILED: ${error.message}`);
    process.exitCode = 1;
  }
}

const commands = {
  async 'store-google'(path) {
    let account;
    try {
      account = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      throw new Error('not a readable JSON key file');
    }
    if (account.type !== 'service_account') throw new Error('not a service-account key file');
    store('google.json', JSON.stringify(account));
    console.log(`Stored. Account address: ${account.client_email}\nNow delete ${path}.`);
  },
  async 'store-bing'() {
    const apikey = readFileSync(0, 'utf8').trim();
    if (!apikey) throw new Error('no key on standard input');
    store('bing.json', JSON.stringify({ apikey }));
    console.log('Stored.');
  },
  async 'google-token'(how) {
    const { method, site } = ownership(how);
    const { token } = await google(SCOPE.verify, 'POST', 'https://www.googleapis.com/siteVerification/v1/token', { site, verificationMethod: method });
    console.log(method === 'FILE' ? `Publish this file at ${SITE}/${token} with the content:\ngoogle-site-verification: ${token}` : `Add this TXT record on ${HOST} (name @):\n${token}`);
  },
  async 'google-verify'(how) {
    const o = ownership(how);
    await google(SCOPE.verify, 'POST', `https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=${o.method}`, { site: o.site });
    await google(SCOPE.write, 'PUT', `${GSC}/${enc(o.property)}`);
    store('property', o.property);
    console.log(`Verified and added: ${o.property}`);
  },
  async submit() {
    await part('Google', async () => {
      await google(SCOPE.write, 'PUT', `${GSC}/${enc(property())}/sitemaps/${enc(SITEMAP)}`);
      return 'sitemap submitted';
    });
    await part('Bing', async () => {
      await bing('POST', 'SubmitFeed', {}, { siteUrl: `${SITE}/`, feedUrl: SITEMAP });
      return 'sitemap submitted';
    });
  },
  async status() {
    const day = (ago) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10);
    await part('Google: sitemap', () => google(SCOPE.read, 'GET', `${GSC}/${enc(property())}/sitemaps/${enc(SITEMAP)}`));
    for (const url of PAGES) {
      await part(`Google: indexing of ${url}`, async () => {
        const r = await google(SCOPE.read, 'POST', 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: property() });
        return r.inspectionResult?.indexStatusResult;
      });
    }
    await part('Google: clicks and impressions by page, last 28 days', async () => {
      const r = await google(SCOPE.read, 'POST', `${GSC}/${enc(property())}/searchAnalytics/query`, { startDate: day(28), endDate: day(0), dimensions: ['page'] });
      return r.rows ?? [];
    });
    await part('Bing: sitemap', () => bing('GET', 'GetFeeds', { siteUrl: `${SITE}/` }));
    for (const url of PAGES) await part(`Bing: crawl of ${url}`, () => bing('GET', 'GetUrlInfo', { siteUrl: `${SITE}/`, url }));
    await part('Bing: crawl issues', () => bing('GET', 'GetCrawlIssues', { siteUrl: `${SITE}/` }));
    await part('Bing: clicks and impressions by query', () => bing('GET', 'GetQueryStats', { siteUrl: `${SITE}/` }));
  },
};

const [name, ...args] = process.argv.slice(2);
try {
  if (!commands[name]) throw new Error(`usage: search.mjs ${Object.keys(commands).join(' | ')}`);
  await commands[name](...args);
} catch (error) {
  console.error(`search: ${error.message}`);
  process.exit(1);
}
