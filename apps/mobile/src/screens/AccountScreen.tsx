import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatCardLabel } from '../payment/formatCardLabel';
import type { CardState } from '../payment/usePaymentCard';
import { i18n } from '../i18n/i18n';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';

export interface DeveloperLink {
  readonly label: string;
  readonly onOpen: () => void;
}

interface AccountScreenProps {
  readonly firstName?: string;
  readonly cardState: CardState;
  readonly onOpenVehicles: () => void;
  readonly onOpenPaymentMethod: () => void;
  readonly onOpenReceipts: () => void;
  readonly onSignOut: () => void;
  readonly developerLink?: DeveloperLink;
}

export function AccountScreen({ firstName, cardState, onOpenVehicles, onOpenPaymentMethod, onOpenReceipts, onSignOut, developerLink }: AccountScreenProps) {
  const colors = useColors();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* A ScrollView keeps the last button reachable at the largest text sizes. */}
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={i18n.t('account.title')} />
        {firstName ? <Profile firstName={firstName} /> : null}
        <View style={[styles.group, { backgroundColor: colors.surface }]}>
          <AccountRow label={i18n.t('account.vehicles')} detail={i18n.t('account.vehiclesHint')} onPress={onOpenVehicles} />
          <AccountRow label={i18n.t('account.paymentMethod')} detail={describeCard(cardState)} onPress={onOpenPaymentMethod} />
          <AccountRow label={i18n.t('receipts.title')} detail={i18n.t('account.receiptsHint')} onPress={onOpenReceipts} />
          {developerLink === undefined ? null : <AccountRow label={developerLink.label} onPress={developerLink.onOpen} />}
        </View>
        <SignOutButton onSignOut={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Profile({ firstName }: { readonly firstName: string }) {
  const colors = useColors();
  return <View style={[styles.profile, { backgroundColor: colors.accent }]}>
    <View style={[styles.avatar, { backgroundColor: colors.onAccent }]}>
      <Text accessible={false} allowFontScaling={false} style={[styles.initial, { color: colors.accent }]}>{Array.from(firstName)[0]?.toUpperCase()}</Text>
    </View>
    <View style={styles.identity}>
      <Text style={[typography.detail, { color: colors.onAccent }]}>{i18n.t('account.profile')}</Text>
      <Text style={[styles.name, { color: colors.onAccent }]}>{firstName}</Text>
    </View>
  </View>;
}

function AccountRow({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={detail ? { text: detail } : {}} onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.sunken : colors.surface, borderBottomColor: colors.line }]}>
      <View style={styles.identity}>
        <Text style={[typography.bodyStrong, { color: colors.ink }]}>{label}</Text>
        {detail ? <Text style={[typography.detail, { color: colors.muted }]}>{detail}</Text> : null}
      </View>
      <Text accessible={false} style={[styles.arrow, { color: colors.muted }]}>›</Text>
    </Pressable>
  );
}

// Stays busy until the sign-out finishes, so a second tap cannot start another one.
function SignOutButton({ onSignOut }: { readonly onSignOut: () => void }) {
  const colors = useColors();
  const [signingOut, setSigningOut] = useState(false);
  const signOut = () => {
    setSigningOut(true);
    void onSignOut();
  };
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: signingOut, disabled: signingOut }}
      disabled={signingOut} onPress={signOut} style={({ pressed }) => [styles.signOut, { backgroundColor: pressed ? colors.sunken : colors.surface }]}>
      <Text style={[typography.button, { color: colors.danger }]}>{i18n.t(signingOut ? 'account.signingOut' : 'account.signOut')}</Text>
    </Pressable>
  );
}

function describeCard(cardState: CardState): string {
  switch (cardState.status) {
    case 'loading':
      return i18n.t('account.cardLoading');
    case 'failed':
      return i18n.t('account.cardUnavailable');
    case 'loaded':
      return cardState.card === null ? i18n.t('account.cardNone') : formatCardLabel(cardState.card);
  }
}

const styles = StyleSheet.create({
  signOut: { minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  profile: { padding: 24, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32 },
  initial: { fontSize: 28, fontWeight: '600' },
  name: { fontSize: 26, fontWeight: '600' },
  group: { borderRadius: 20, overflow: 'hidden' },
  identity: { flex: 1, gap: 4 },
  arrow: { fontSize: 24 },
  row: { minHeight: 56, padding: spacing.medium, flexDirection: 'row', alignItems: 'center', gap: spacing.small, borderBottomWidth: StyleSheet.hairlineWidth },
  screen: { flex: 1 },
  content: { gap: spacing.medium, paddingHorizontal: spacing.screenEdge, paddingBottom: spacing.large },
});
