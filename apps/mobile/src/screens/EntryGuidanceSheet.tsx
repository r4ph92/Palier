import type { CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextButton } from '../components/TextButton';
import { i18n } from '../i18n/i18n';
import { spacing } from '../theme/tokens';
import { useColors } from '../theme/useColors';
import { useReducedMotion } from '../theme/useReducedMotion';
import { ParkingGuidance } from './ParkingGuidance';

interface EntryGuidanceSheetProps {
  readonly session: CurrentParkingSession;
  readonly currentAisle: PlanAisle | null;
  readonly onClose: () => void;
  // The arrival question is presented from this sheet: iOS does not present a second modal beside an open one.
  readonly children?: ReactNode;
}

// Opens over every tab once the barrier opens, so the way to the spot is the first thing the driver sees in the lot.
export function EntryGuidanceSheet({ session, currentAisle, onClose, children }: EntryGuidanceSheetProps) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  return (
    <Modal testID="entry-guidance" animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      {/* A modal is a new native root: without its own provider the insets read zero and the header sits under the status bar. */}
      <SafeAreaProvider>
        <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvas }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <SheetHeader levelCode={session.spot.levelCode} onClose={onClose} />
            <ParkingGuidance session={session} currentAisle={currentAisle} />
          </ScrollView>
          {children}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function SheetHeader({ levelCode, onClose }: { readonly levelCode: string; readonly onClose: () => void }) {
  return (
    <ScreenHeader
      eyebrow={i18n.t('session.entryGuidance.level', { level: levelCode })}
      title={i18n.t('session.entryGuidance.title')}
      action={<TextButton label={i18n.t('session.entryGuidance.close')} onPress={onClose} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.medium, paddingHorizontal: spacing.screenEdge, paddingBottom: spacing.large },
});
