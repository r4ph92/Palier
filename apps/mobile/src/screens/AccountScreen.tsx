import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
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
  readonly cardState: CardState;
  readonly onOpenVehicles: () => void;
  readonly onOpenPaymentMethod: () => void;
  readonly onOpenReceipts: () => void;
  readonly onSignOut: () => void;
  readonly developerLink?: DeveloperLink;
}

export function AccountScreen({ cardState, onOpenVehicles, onOpenPaymentMethod, onOpenReceipts, onSignOut, developerLink }: AccountScreenProps) {
  const colors = useColors();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* A ScrollView keeps the last button reachable at the largest text sizes. */}
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={i18n.t('account.title')} />
        <View style={[styles.group, { backgroundColor: colors.surface }]}>
          <AccountRow label={i18n.t('account.vehicles')} onPress={onOpenVehicles} />
          <AccountRow label={i18n.t('account.paymentMethod')} detail={describeCard(cardState)} onPress={onOpenPaymentMethod} />
          <AccountRow label={i18n.t('receipts.title')} onPress={onOpenReceipts} />
          {developerLink === undefined ? null : <AccountRow label={developerLink.label} onPress={developerLink.onOpen} />}
        </View>
        <SignOutButton onSignOut={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

function AccountRow({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={detail ? { text: detail } : {}} onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.sunken : colors.surface, borderBottomColor: colors.line }]}>
      <View style={styles.identity}>
        <Text style={[typography.bodyStrong, { color: colors.ink }]}>{label}</Text>
        {detail ? <Text style={[typography.body, { color: colors.muted }]}>{detail}</Text> : null}
      </View>
      <Text accessible={false} style={[styles.arrow, { color: colors.muted }]}>›</Text>
    </Pressable>
  );
}

// Stays busy until the sign-out finishes, so a second tap cannot start another one.
function SignOutButton({ onSignOut }: { readonly onSignOut: () => void }) {
  const [signingOut, setSigningOut] = useState(false);
  const signOut = () => {
    setSigningOut(true);
    void onSignOut();
  };
  return (
    <PrimaryButton
      label={i18n.t(signingOut ? 'account.signingOut' : 'account.signOut')}
      busy={signingOut}
      onPress={signOut}
    />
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
  group: { borderRadius: 20, overflow: 'hidden' },
  identity: { flex: 1, gap: 4 },
  arrow: { fontSize: 24 },
  row: { minHeight: 56, padding: spacing.medium, flexDirection: 'row', alignItems: 'center', gap: spacing.small, borderBottomWidth: StyleSheet.hairlineWidth },
  screen: { flex: 1 },
  content: { gap: spacing.medium, paddingHorizontal: spacing.medium, paddingBottom: spacing.large },
});
