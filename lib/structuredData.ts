import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from './site';

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** JSON-LD for a public page: the Honto organization, the website and the page itself, linked by id. */
export function pageJsonLd(page: { path: string; name: string; description: string; lang?: string }) {
  const url = absoluteUrl(page.path);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORG_ID,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo-512.png`, width: 512, height: 512 },
        description: SITE_DESCRIPTION,
      },
      { '@type': 'WebSite', '@id': WEBSITE_ID, url: SITE_URL, name: SITE_NAME, description: SITE_DESCRIPTION, inLanguage: 'en', publisher: { '@id': ORG_ID } },
      {
        '@type': 'WebPage',
        '@id': page.path === '/' ? `${SITE_URL}/#webpage` : `${url}#webpage`,
        url,
        name: page.name,
        description: page.description,
        inLanguage: page.lang ?? 'en',
        isPartOf: { '@id': WEBSITE_ID },
        ...(page.path === '/' ? { about: { '@id': ORG_ID } } : {}),
      },
    ],
  };
}
