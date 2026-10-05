import { WelcomeScreen } from '@/components/auth/WelcomeScreen';
import { OnboardingPager } from '@/components/onboarding/OnboardingPager';
import { useOnboarding } from '@/providers/OnboardingProvider';

// Giriş kapısı: tanıtım yalnızca ilk açılışta gösterilir, sonrasında (çıkış yapınca da) doğrudan hoş geldin.
// Oturumu olan kullanıcı bu rotayı hiç görmez ((auth) grubu yalnızca oturumsuz için açık).
// Bayrak kökte okunur; splash bu okuma bitene kadar açık kalır (bkz. app/_layout.tsx).
export default function LoginScreen() {
  const { seen, markSeen } = useOnboarding();
  return seen ? <WelcomeScreen /> : <OnboardingPager onDone={markSeen} />;
}
