import type { Metadata } from 'next';
import { BookFlow } from '@/components/BookFlow';
import { JsonLd } from '@/components/JsonLd';
import { LANGS, t, type Lang } from '@/lib/questionnaire';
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

/** The Spanish and Portuguese questionnaires are localized versions of one page, so every language names /book as canonical. */
export function generateMetadata({ searchParams }: Props): Metadata {
  return { ...bookText(langOf(searchParams.lang)), alternates: { canonical: '/book' } };
}

export default function BookPage({ searchParams }: Props) {
  const lang = langOf(searchParams.lang);
  const english = bookText('en');
  return (
    <>
      {/* Structured data describes the canonical page, so only the English version carries it. */}
      {lang === 'en' && <JsonLd data={pageJsonLd({ path: '/book', name: english.title, description: english.description })} />}
      <BookFlow initialLang={lang} />
    </>
  );
}
