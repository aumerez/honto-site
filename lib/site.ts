/** Sign-in link is hidden for now; set to true to show it again. */
export const SHOW_SIGN_IN = false;

/** Canonical production origin. Canonical URLs, the sitemap, robots.txt and structured data are all built from it. */
export const SITE_URL = 'https://honto.ai';
export const SITE_NAME = 'Honto';
export const SITE_TITLE = 'Honto — AI platform for connected business operations';
export const SITE_DESCRIPTION = 'Break silos and grow your business. Honto connects your teams, data and AI agents in one workspace.';

/** Absolute canonical URL of a public path. */
export const absoluteUrl = (path: string) => (path === '/' ? SITE_URL : `${SITE_URL}${path}`);

/*
 * Owner decisions still open. Each value below keeps today's behavior until the owner rules.
 */

/** O1. How /book?lang=es and /book?lang=pt are indexed: 'indexed' (own canonical, hreflang, sitemap), 'conversion' (canonical to /book) or 'undecided' (no canonical, not in the sitemap). */
export type LocalizedBookingPolicy = 'undecided' | 'indexed' | 'conversion';
export const LOCALIZED_BOOKING = 'undecided' as LocalizedBookingPolicy;

export const bookPath = (lang: string) => (lang === 'en' ? '/book' : `/book?lang=${lang}`);

/** hreflang map for the three questionnaire languages (used only when they are indexed separately). */
export const bookAlternates = () => ({
  en: absoluteUrl(bookPath('en')),
  es: absoluteUrl(bookPath('es')),
  pt: absoluteUrl(bookPath('pt')),
  'x-default': absoluteUrl(bookPath('en')),
});

/** O2. The homepage customer story still holds placeholders; set to false to hide the section. */
export const SHOW_CUSTOMER_STORY = true;

/** O3. The IT questionnaire link in Book a demo points to a page that does not exist; set to false to hide it. */
export const SHOW_IT_QUESTIONNAIRE_LINK = true;
