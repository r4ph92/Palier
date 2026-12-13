import type { CurrentParkingSession, EntrySessionState } from '@palier/shared-types';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatClockTime } from '../i18n/formatClockTime';
import { formatElapsed } from '../i18n/formatElapsed';
import { formatMoney } from '../i18n/formatMoney';
import { currentLanguage, i18n } from '../i18n/i18n';
import type { CurrentParkingSessionReading, ReadProgress } from '../parkingSessions/useCurrentParkingSession';
import { unbrokenSpotNumber } from '../spots/spotNumber';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { canCorrect, CorrectSpotButton, useSpotCorrection, type CorrectionRequest, type SpotCorrection } from './CorrectSpot';
import { OfflineNotice } from './OfflineNotice';
import { canReportSpotTaken, useNoneFreeNotice, type NoneFreeNotice } from './ReportSpotTaken';
import { SessionSpot, useParkedArrival, type ParkedArrival } from './SessionSpot';
import type { WhereParkedFraming } from './WhereParkedScreen';

interface CurrentParkingSessionScreenProps {
  // Carries when the app last heard from Palier, so a driver without signal knows how old the amount is.
  readonly reading: CurrentParkingSessionReading;
  readonly progress: ReadProgress;
  readonly onRetry: () => void;
  readonly notice?: ReactNode;
  readonly guidance?: ReactNode;
  // Asks where the car is in place of the details: while the session is PARKED_UNCONFIRMED, or while the driver corrects a presumed spot.
  readonly whereParked?: (framing: WhereParkedFraming) => ReactNode;
  // « Place prise » while the driver has not parked; onNoneFree shows why the question follows when no other spot is free.
  readonly reportSpotTaken?: (onNoneFree: () => void) => ReactNode;
  // « Ouvrir la barrière de sortie », under the figures it settles; absent while the entry is not confirmed.
  readonly exit?: ReactNode;
  // The scan result holding VoiceOver's focus gave way to this screen: the focus moves to the spot.
  readonly shouldFocusSpotOnArrival?: boolean;
  // The tapped notification opens « Ce n’est pas ma place » once the spot is presumed.
  readonly correctionRequest?: CorrectionRequest | null;
}

// Everything shown comes from the API, priced by its clock; the screen never counts time on its own.
export function CurrentParkingSessionScreen(props: CurrentParkingSessionScreenProps) {
  const colors = useColors();
  const { reading, progress, onRetry } = props;
  const arrival = useParkedArrival(reading.session);
  const correction = useSpotCorrection(reading.session, props.correctionRequest);
  const noneFree = useNoneFreeNotice(reading.session);
  const offline = reading.isStale ? <OfflineNotice message={offlineMessageOf(reading.session)} progress={progress} onRetry={onRetry} /> : null;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader eyebrow={i18n.t('session.eyebrow')} title={reading.session.lotName} />
        <SessionBody {...props} offline={offline} arrival={arrival} correction={correction} noneFree={noneFree} />
      </ScrollView>
    </SafeAreaView>
  );
}

interface SessionDetailsProps extends CurrentParkingSessionScreenProps {
  readonly offline: ReactNode;
  readonly arrival: ParkedArrival;
  readonly correction: SpotCorrection;
  readonly noneFree: NoneFreeNotice;
}

type SessionView = 'question' | 'correction' | 'details';

// The form replaces the details: A-1, its guidance and the figures would pull the driver away from the one answer asked.
function sessionViewOf(state: EntrySessionState, isCorrecting: boolean): SessionView {
  if (state === 'PARKED_UNCONFIRMED') {
    return 'question';
  }
  return canCorrect(state) && isCorrecting ? 'correction' : 'details';
}

function SessionBody(props: SessionDetailsProps) {
  const view = sessionViewOf(props.reading.session.state, props.correction.isCorrecting);
  if (view === 'details') {
    return <SessionDetails {...props} />;
  }
  return <>{props.whereParked?.(framingOf(view, props))}</>;
}

// A correction has no free spot list nor amount, so the offline notice of either would speak of something not shown.
// The notice names the reported spot, still the session's own: the only answer left when no other spot fits (decision 022).
function framingOf(view: Exclude<SessionView, 'details'>, { reading, offline, correction, noneFree }: SessionDetailsProps): WhereParkedFraming {
  if (view === 'question') {
    const notice = noneFree.isShown ? i18n.t('session.spotTaken.noneFree', { number: unbrokenSpotNumber(reading.session.spot) }) : undefined;
    return { title: i18n.t('session.whereParked.question'), numberLabel: i18n.t('session.whereParked.numberLabel'), offline, notice };
  }
  return {
    title: i18n.t('session.whereParked.notMySpot'),
    numberLabel: i18n.t('session.whereParked.correctedNumberLabel'),
    offline: null,
    onCancel: correction.cancel,
  };
}

// The question shows free spots, not an amount: its notice says which figures are old.
function offlineMessageOf(session: CurrentParkingSession): string {
  return i18n.t(session.state === 'PARKED_UNCONFIRMED' ? 'session.whereParked.offline' : 'session.offline');
}

function SessionDetails(props: SessionDetailsProps) {
  const { reading, offline, arrival, notice, guidance, exit, shouldFocusSpotOnArrival = false } = props;
  const { session, readAt } = reading;
  return (
    <>
      <SessionSpot session={session} arrival={arrival} shouldFocusOnArrival={shouldFocusSpotOnArrival} />
      <SpotAction {...props} />
      {guidance}
      {offline}
      {notice}
      <SessionAmount session={session} />
      <SessionTimes session={session} />
      <UpdatedAt readAt={readAt} />
      {session.state === 'CREATED' ? null : exit}
    </>
  );
}

function SpotAction({ reading, correction, noneFree, reportSpotTaken }: SessionDetailsProps) {
  const { state } = reading.session;
  if (canCorrect(state)) {
    return <CorrectSpotButton correction={correction} />;
  }
  return canReportSpotTaken(state) ? <>{reportSpotTaken?.(noneFree.show)}</> : null;
}

function SessionTimes({ session }: { readonly session: CurrentParkingSession }) {
  const language = currentLanguage();
  return (
    <View>
      <FigureRow lead={i18n.t('session.enteredLead')} value={formatClockTime(new Date(session.enteredAt), language)} />
      <FigureRow lead={i18n.t('session.elapsedLead')} value={formatElapsed(session.elapsedMinutes, language)} />
    </View>
  );
}

// The time is a figure like the others, in mono (gesture 3), inside a muted sentence.
function UpdatedAt({ readAt }: { readonly readAt: Date }) {
  const colors = useColors();
  return (
    <Text style={[typography.body, { color: colors.muted }]}>
      {i18n.t('session.updatedAtLead')}
      <Text style={typography.figure}>{formatClockTime(readAt, currentLanguage())}</Text>
    </Text>
  );
}

// After the spot, the amount is what the driver came for: the largest figure, with the cap it never exceeds.
function SessionAmount({ session }: { readonly session: CurrentParkingSession }) {
  const language = currentLanguage();
  const colors = useColors();
  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      <Figure lead={i18n.t('session.amountLead')} value={formatMoney(session.amountCents, language)} leadStyle={typography.bodyStrong} valueStyle={typography.sessionAmount} />
      <Figure lead={i18n.t('session.capLead')} value={formatMoney(session.dailyCapCents, language)} />
      {session.elapsedMinutes > MINUTES_PER_DAY ? <OverDayNotice /> : null}
    </View>
  );
}

const MINUTES_PER_DAY = 24 * 60;

// Past 24 hours the amount keeps growing beyond the cap held on the card: the driver is told before the exit, not at it.
function OverDayNotice() {
  const colors = useColors();
  return <Text style={[typography.body, { color: colors.ink }]}>{i18n.t('session.overDay')}</Text>;
}

interface FigureProps {
  readonly lead: string;
  readonly value: string;
  readonly leadStyle?: TextStyle;
  readonly valueStyle?: TextStyle;
}

// One sentence, so VoiceOver reads « Montant à ce jour : 9,75 $ » together; the figure itself is in mono (gesture 3).
function Figure({ lead, value, leadStyle = typography.body, valueStyle = typography.figure }: FigureProps) {
  const colors = useColors();
  return (
    <Text style={[leadStyle, { color: colors.ink }]}>
      {lead}
      <Text style={valueStyle}>{value}</Text>
    </Text>
  );
}

// List lines are separated by thin rules, without cards (docs/design.md, gesture 2).
function FigureRow({ lead, value }: Pick<FigureProps, 'lead' | 'value'>) {
  const colors = useColors();
  return (
    <View style={[styles.row, { borderBottomColor: colors.line }]}>
      <Figure lead={lead} value={value} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.large, paddingHorizontal: spacing.screenEdge, paddingBottom: spacing.large },
  group: { gap: spacing.small, padding: 20, borderRadius: 20 },
  row: { paddingVertical: spacing.small, borderBottomWidth: StyleSheet.hairlineWidth },
});
