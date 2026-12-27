import type { Metadata } from 'next';
import { BookFlow } from '@/components/BookFlow';
import { JsonLd } from '@/components/JsonLd';
import { LANGS, t, type Lang } from '@/lib/questionnaire';
import { LOCALIZED_BOOKING, bookAlternates, bookPath } from '@/lib/site';
import { pageJsonLd } from '@/lib/structuredData';

type Props = { searchParams: { lang?: string } };

const langOf = (value?: string): Lang => ((LANGS as readonly string[]).includes(value ?? '') ? (value as Lang) : 'en');
/** English keeps its own wording; Spanish and Portuguese reuse the questionnaire's existing translations. */
function bookText(lang: Lang) {
  if (lang === 'en') {
    return {
      title: 'Book a demo — Honto',
      description: 'Bring us a process that gets stuck. See your AI maturity map and book a demo built around your business.',
    };
  }
  const eyebrow = t('eyebrow', lang);
  return {
    title: `${eyebrow.charAt(0)}${eyebrow.slice(1).toLowerCase()} — Honto`,
    description: `${t('introTitle', lang)} ${t('introSub', lang)}`,
  };
}

/** O1 decides the Spanish and Portuguese canonical; until then those two variants declare none. */
function bookCanonical(lang: Lang): Metadata['alternates'] {
  if (LOCALIZED_BOOKING === 'indexed') return { canonical: bookPath(lang), languages: bookAlternates() };
  if (lang === 'en' || LOCALIZED_BOOKING === 'conversion') return { canonical: '/book' };
  return undefined;
}

export function generateMetadata({ searchParams }: Props): Metadata {
  const lang = langOf(searchParams.lang);
  return { ...bookText(lang), alternates: bookCanonical(lang) };
}

export default function BookPage({ searchParams }: Props) {
  const lang = langOf(searchParams.lang);
  const { title, description } = bookText(lang);
  const path = LOCALIZED_BOOKING === 'indexed' ? bookPath(lang) : '/book';
  return (
    <>
      {(lang === 'en' || LOCALIZED_BOOKING === 'indexed') && <JsonLd data={pageJsonLd({ path, name: title, description, lang })} />}
      <BookFlow initialLang={lang} />
    </>
  );
}
