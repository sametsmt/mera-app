import * as AppleAuthentication from 'expo-apple-authentication';
import { StyleSheet } from 'react-native';

import { radius } from '@/theme';

type Props = {
  onPress: () => void;
  disabled?: boolean;
};

export function AppleSignInButton({ onPress, disabled }: Props) {
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={radius.md}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
      pointerEvents={disabled ? 'none' : 'auto'}
    />
  );
}

const styles = StyleSheet.create({
  button: { height: 52, width: '100%' },
  disabled: { opacity: 0.55 },
});
