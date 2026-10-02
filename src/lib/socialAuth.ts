import { supabase } from '@/lib/supabase';
import { AuthFlowError, type SignInResult } from '@/lib/socialAuth.types';

export { AuthFlowError };
export type { SignInResult };

// Varsayılan (web) sürüm: native giriş modülleri import edilmez. iOS/Android için socialAuth.native.ts kullanılır.
export const socialAuthSupported = false;
export const appleSignInSupported = false;

export async function signInWithGoogle(): Promise<SignInResult> {
  return 'cancelled';
}

export async function signInWithApple(): Promise<SignInResult> {
  return 'cancelled';
}

export async function signOutAll(): Promise<void> {
  await supabase.auth.signOut();
}
