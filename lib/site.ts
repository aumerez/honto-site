/** Sign-in link is hidden for now; set to true to show it again. */
export const SHOW_SIGN_IN = false;

/** Canonical production origin. Canonical URLs, the sitemap, robots.txt and structured data are all built from it. */
export const SITE_URL = 'https://honto.ai';
export const SITE_NAME = 'Honto';
export const SITE_TITLE = 'Honto — AI platform for connected business operations';
export const SITE_DESCRIPTION = 'Break silos and grow your business. Honto connects your teams, data and AI agents in one workspace.';

/** Absolute canonical URL of a public path. */
export const absoluteUrl = (path: string) => (path === '/' ? SITE_URL : `${SITE_URL}${path}`);

/** The customer story still holds placeholders; set to true once a verified story replaces them. */
export const SHOW_CUSTOMER_STORY = false;

/** The IT questionnaire link in Book a demo points to a page that does not exist yet; set to true once it does. */
export const SHOW_IT_QUESTIONNAIRE_LINK = false;
