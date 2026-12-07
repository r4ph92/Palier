import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../components/ScreenHeader';
import { TextButton } from '../../components/TextButton';
import { useColors } from '../../theme/useColors';
import { MINIMUM_TOUCH_TARGET, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { formatLogTime } from '../formatLogTime';
import type { BeaconDiagnosticSession, DiagnosticSnapshot } from './BeaconDiagnosticSession';
import { describeMinor, describeSurvival, describeWalks } from './describeDiagnostic';

const MAX_FONT_SCALE = 2;
const REFRESH_MS = 1000;

interface BeaconDiagnosticPanelProps {
  // Null when the build has no native beacon module (Expo Go, simulator, tests).
  readonly session: BeaconDiagnosticSession | null;
  readonly share: (report: string) => void;
  readonly onBack: () => void;
}

export function BeaconDiagnosticPanel({ session, share, onBack }: BeaconDiagnosticPanelProps) {
  const colors = useColors();
  return (
    <SafeAreaView testID="BeaconDiagnosticPanel" edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader eyebrow="Développeur" title="Diagnostic balises" action={<TextButton label="Retour" onPress={onBack} />} />
        {session === null ? (
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.body, styles.paragraph, { color: colors.muted }]}>
            Module natif absent. Installe un development build sur un iPhone avec « npx expo run:ios --device ».
          </Text>
        ) : (
          <SessionView session={session} share={share} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SessionView({ session, share }: { readonly session: BeaconDiagnosticSession; readonly share: (report: string) => void }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.snapshot);
  useRefreshWhileRunning(session, snapshot.running);
  return (
    <View>
      <Summary snapshot={snapshot} />
      <SessionActions session={session} snapshot={snapshot} share={share} />
      <WalkActions session={session} snapshot={snapshot} />
      <GroupLabel title="Journal" />
      {snapshot.recentLines.map((line) => (
        <LogLine key={line.id} at={line.at} text={line.text} />
      ))}
    </View>
  );
}

interface ActionsProps {
  readonly session: BeaconDiagnosticSession;
  readonly snapshot: DiagnosticSnapshot;
}

function SessionActions({ session, snapshot, share }: ActionsProps & { readonly share: (report: string) => void }) {
  return (
    <>
      <GroupLabel title="Session" />
      {snapshot.running ? <ActionRow label="Arrêter" onPress={() => session.stop()} /> : <ActionRow label="Démarrer" onPress={() => session.start()} />}
      <ActionRow label="Arrêter la localisation en arrière-plan" disabled={!snapshot.keepingAlive} onPress={() => session.stopKeepAlive()} />
      {/* Enabled without a session too: after iOS relaunched the app, the native journal is the only log left. */}
      <ActionRow label="Exporter le journal" onPress={() => void session.report().then(share)} />
    </>
  );
}

function WalkActions({ session, snapshot }: ActionsProps) {
  const walking = snapshot.midlineAt !== null;
  return (
    <>
      <GroupLabel title="Passages entre allées" />
      <ActionRow label="Ligne du milieu" disabled={!snapshot.running || walking} onPress={() => session.markMidline()} />
      <ActionRow label="Fin du passage" disabled={!snapshot.running || !walking} onPress={() => session.endWalk()} />
    </>
  );
}

function Summary({ snapshot }: { readonly snapshot: DiagnosticSnapshot }) {
  const colors = useColors();
  const rows = [
    `Allée la plus proche : ${describeMinor(snapshot.nearestMinor)}`,
    snapshot.survival === null ? 'Survie : aucune session' : `Survie : ${describeSurvival(snapshot.survival)}`,
    `Passages réussis : ${describeWalks(snapshot.walks)}`,
  ];
  return (
    <View testID="DiagnosticSummary" accessibilityLiveRegion="polite">
      {rows.map((row) => (
        <Text key={row.split(' :')[0]} maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.body, styles.summaryRow, { color: colors.ink }]}>
          {row}
        </Text>
      ))}
    </View>
  );
}

function GroupLabel({ title }: { readonly title: string }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.eyebrow, styles.groupLabel, { color: colors.muted }]}>
      {title}
    </Text>
  );
}

function ActionRow({ label, onPress, disabled = false }: { readonly label: string; readonly onPress: () => void; readonly disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.line, opacity: disabled || pressed ? 0.4 : 1 }]}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.body, { color: colors.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function LogLine({ at, text }: { readonly at: number; readonly text: string }) {
  const colors = useColors();
  return (
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.countLabel, styles.logLine, { color: colors.ink, borderBottomColor: colors.line }]}>
      {`${formatLogTime(new Date(at))}  ${text}`}
    </Text>
  );
}

// The survival verdict counts the silence up to now, so it must move even when no callback arrives.
function useRefreshWhileRunning(session: BeaconDiagnosticSession, running: boolean): void {
  useEffect(() => {
    if (!running) {
      return undefined;
    }
    const timer = setInterval(() => session.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [session, running]);
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.medium, paddingBottom: spacing.large },
  paragraph: { paddingVertical: spacing.medium },
  summaryRow: { paddingVertical: spacing.small },
  groupLabel: { paddingTop: spacing.large, paddingBottom: spacing.small },
  logLine: { paddingVertical: spacing.small, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { justifyContent: 'center', minHeight: MINIMUM_TOUCH_TARGET, borderBottomWidth: StyleSheet.hairlineWidth },
});
