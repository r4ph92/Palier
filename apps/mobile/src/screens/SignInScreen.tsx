import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { PalierStatusError } from '../api/LotsClient';
import { BiometricUnlock } from '../auth/BiometricUnlock';
import type { IdentityProviderName } from '../auth/ProviderSignIn';
import { FieldError } from '../components/FieldError';
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from 'expo-apple-authentication';
import googleMark from '../../assets/sign-in/google.png';
import { ScreenFrame } from '../components/ScreenFrame';
import { ScreenHeader } from '../components/ScreenHeader';
import { i18n } from '../i18n/i18n';
import type { TestSignIn } from '../testSignIn/TestSignIn';
import { spacing } from '../theme/tokens';
import { useColors } from '../theme/useColors';
import { useSingleFlight } from '../useSingleFlight';

const CONFLICT = 409;

interface SignInScreenProps {
  readonly testSignIn: TestSignIn | null;
  readonly onSignedIn: (token: string, restored?: boolean) => Promise<void>;
  readonly onContinueWith: (provider: IdentityProviderName) => Promise<void>;
}

export function SignInScreen({ testSignIn, onSignedIn, onContinueWith }: SignInScreenProps) {
  return (
    <ScreenFrame>
      <Monogram />
      <ScreenHeader eyebrow="Palier" title={i18n.t('signIn.title')} />
      <BiometricUnlock onSignedIn={(token, restored) => onSignedIn(token, restored)} />
      <ProviderButtons onContinueWith={onContinueWith} />
      {testSignIn === null ? null : <testSignIn.Section client={testSignIn.client} onSignedIn={onSignedIn} />}
    </ScreenFrame>
  );
}

function Monogram() {
  const colors = useColors();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.badge, { backgroundColor: colors.accent }]}>
      <Text allowFontScaling={false} style={[styles.monogram, { color: colors.onAccent }]}>P</Text>
    </View>
  );
}

// Apple comes first: App Store rule 4.8 requires it beside any other third-party sign-in.
function ProviderButtons({ onContinueWith }: { readonly onContinueWith: SignInScreenProps['onContinueWith'] }) {
  const { runningKey, failure, continueWith } = useContinueWith(onContinueWith);
  const appleStyle = useColorScheme() === 'dark' ? AppleAuthenticationButtonStyle.WHITE : AppleAuthenticationButtonStyle.BLACK;
  return (
    <View style={styles.providers}>
      <View pointerEvents={runningKey ? 'none' : 'auto'} style={styles.providersGroup}>
        {/* The key remounts the native button: it does not redraw when only its style changes. */}
        <AppleAuthenticationButton key={appleStyle} accessibilityRole="button" accessibilityLabel={i18n.t('signIn.apple')}
          accessibilityState={{ disabled: runningKey !== null, busy: runningKey === 'apple' }}
          buttonType={AppleAuthenticationButtonType.CONTINUE} buttonStyle={appleStyle}
          cornerRadius={8} style={styles.providerButton} onPress={() => continueWith('apple')} />
        <GoogleButton disabled={runningKey !== null} busy={runningKey === 'google'} onPress={() => continueWith('google')} />
      </View>
      {runningKey && <ActivityIndicator accessibilityLabel={i18n.t('signIn.busy')} />}
      {failure === null ? null : <FieldError message={i18n.t(`signIn.${failure}`)} />}
    </View>
  );
}

function GoogleButton({ disabled, busy, onPress }: { disabled: boolean; busy: boolean; onPress: () => void }) {
  const label = i18n.t('signIn.google');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.providerButton, styles.google, pressed && styles.pressed]}>
      <Image accessible={false} source={googleMark} style={styles.googleMark} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.googleLabel}>{label}</Text>
    </Pressable>
  );
}

type SignInFailure = 'failed' | 'accountExists';

// 409: the email's account cannot be joined by this provider, so the person must use the way it was created.
function failureOf(error: unknown): SignInFailure {
  return error instanceof PalierStatusError && error.status === CONFLICT ? 'accountExists' : 'failed';
}

// One provider at a time; any failure, from the sheet or from Palier, reads the same to the person.
function useContinueWith(onContinueWith: SignInScreenProps['onContinueWith']) {
  const { runningKey, run } = useSingleFlight<IdentityProviderName>();
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const continueWith = (provider: IdentityProviderName) =>
    run(provider, () => {
      setFailure(null);
      return onContinueWith(provider).catch((error: unknown) => setFailure(failureOf(error)));
    });
  return { runningKey, failure, continueWith };
}

const styles = StyleSheet.create({
  providerButton: { width: '100%', height: 50 },
  google: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 12,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775', borderRadius: 8 },
  googleMark: { width: 20, height: 20 },
  googleLabel: { flexShrink: 1, color: '#1F1F1F', fontSize: 20, fontWeight: '500' },
  pressed: { backgroundColor: '#F2F3F4' },
  providersGroup: { gap: spacing.small },
  providers: { gap: spacing.small, paddingBottom: spacing.large },
  badge: { marginTop: spacing.extraLarge, width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  monogram: { fontSize: 44, fontWeight: '700' },
});
