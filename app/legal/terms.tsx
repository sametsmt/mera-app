import { LegalDocument } from '@/components/legal/LegalDocument';
import { termsSections } from '@/constants/legalTexts';

export default function TermsScreen() {
  return <LegalDocument title="Kullanım Koşulları" sections={termsSections()} />;
}
