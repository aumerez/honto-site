import type { MetadataRoute } from 'next';
import { LOCALIZED_BOOKING, absoluteUrl, bookAlternates, bookPath } from '@/lib/site';

/** Canonical, indexable public pages only. No dates: the site has no reliable per-page modification date. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [{ url: absoluteUrl('/') }, { url: absoluteUrl('/technical') }];
  if (LOCALIZED_BOOKING !== 'indexed') return [...pages, { url: absoluteUrl('/book') }];
  const languages = bookAlternates();
  return [...pages, ...(['en', 'es', 'pt'] as const).map((lang) => ({ url: absoluteUrl(bookPath(lang)), alternates: { languages } }))];
}
