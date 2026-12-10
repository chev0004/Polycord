import { getLegalDocument, LegalDocument } from '@/features/Legal';
import { tracePage } from '@/lib/pageLoadTrace';
import { pageTitle } from '@/lib/pageTitle';

export const generateMetadata = pageTitle('privacy', '/legal/privacy');

async function PrivacyRoute({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const content = getLegalDocument(lang, 'privacy');

  return <LegalDocument locale={lang} documentId="privacy" content={content} />;
}

export default tracePage('legal/privacy', PrivacyRoute);
