import { LegalDocument } from '@/components/legal/LegalDocument';
import { privacySections } from '@/constants/legalTexts';

export default function PrivacyScreen() {
  return <LegalDocument title="Gizlilik Politikası" sections={privacySections()} />;
}
