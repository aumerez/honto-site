import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/**
 * Canonical, indexable public pages only. The Spanish and Portuguese questionnaires are the same page as /book
 * and are left out. No dates: the site has no reliable per-page modification date.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/technical', '/book'].map((path) => ({ url: absoluteUrl(path) }));
}
