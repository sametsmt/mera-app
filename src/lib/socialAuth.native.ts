import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import { AuthFlowError, type SignInResult } from '@/lib/socialAuth.types';

export { AuthFlowError };
export type { SignInResult };

export const socialAuthSupported = true;
export const appleSignInSupported = Platform.OS === 'ios';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

export async function signInWithGoogle(): Promise<SignInResult> {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return 'cancelled';

    const idToken = response.data.idToken;
    if (!idToken) throw new AuthFlowError('Google kimlik bilgisi alınamadı.');

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });
    if (error) throw new AuthFlowError('Google ile giriş yapılamadı. Lütfen tekrar deneyin.');
    return 'success';
  } catch (e) {
    if (e instanceof AuthFlowError) throw e;
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) return 'cancelled';
      if (e.code === statusCodes.IN_PROGRESS) return 'cancelled';
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new AuthFlowError('Google Play Hizmetleri bu cihazda kullanılamıyor.');
      }
    }
    throw new AuthFlowError('Google ile giriş yapılamadı. Lütfen tekrar deneyin.');
  }
}

export async function signInWithApple(): Promise<SignInResult> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) {
      throw new AuthFlowError('Apple kimlik bilgisi alınamadı.');
    }

    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });
    if (error) throw new AuthFlowError('Apple ile giriş yapılamadı. Lütfen tekrar deneyin.');

    // Apple adı yalnızca ilk girişte verir. Profildeki ad boşsa yaz, doluysa ezme.
    const { givenName, familyName } = credential.fullName ?? {};
    const appleName = [givenName, familyName].filter(Boolean).join(' ').trim();
    if (appleName && data.user) {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profile && !profile.full_name?.trim()) {
          await supabase.from('profiles').update({ full_name: appleName }).eq('id', data.user.id);
        }
      } catch {
        // Ad yazılamazsa giriş başarılı sayılır; kullanıcı profilden girebilir.
      }
    }
    return 'success';
  } catch (e) {
    if (e instanceof AuthFlowError) throw e;
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'cancelled';
    throw new AuthFlowError('Apple ile giriş yapılamadı. Lütfen tekrar deneyin.');
  }
}

export async function signOutAll(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Google oturumu yoksa (Apple ile girildiyse) sorun değil.
  }
  await supabase.auth.signOut();
}
