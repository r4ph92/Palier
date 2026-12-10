import type { AssignedSpot } from '@palier/shared-types';
import { Modal, StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { SpotNumberText } from '../components/SpotNumberText';
import { useAnnouncement } from '../components/useAnnouncement';
import { i18n } from '../i18n/i18n';
import { unbrokenSpotNumber } from '../spots/spotNumber';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';

export interface ArrivalAnswers {
  readonly onYes: () => void;
  readonly onNo: () => void;
}

interface ArrivalQuestionProps {
  readonly spot: AssignedSpot;
  readonly answers: ArrivalAnswers;
}

// A pop-up over any tab, so a driver who drives or walks notices it: inside the guidance it got lost (real test, 8 December).
// The system back gesture answers « Non ». Queued after the guidance sentence, which appears with it.
export function ArrivalQuestion({ spot, answers }: ArrivalQuestionProps) {
  const colors = useColors();
  useAnnouncement(i18n.t('session.plan.arrivalLead') + unbrokenSpotNumber(spot) + i18n.t('session.plan.arrivalTrail'), 0, { queued: true });
  return (
    <Modal testID="arrival-question" transparent animationType="fade" onRequestClose={answers.onNo}>
      <View style={styles.backdrop}>
        <View style={[styles.scrim, { backgroundColor: colors.ink }]} />
        <QuestionCard spot={spot} answers={answers} />
      </View>
    </Modal>
  );
}

function QuestionCard({ spot, answers }: ArrivalQuestionProps) {
  const colors = useColors();
  return (
    <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.surface }]}>
      <SpotNumberText
        spot={spot}
        lead={i18n.t('session.plan.arrivalLead')}
        trail={i18n.t('session.plan.arrivalTrail')}
        style={[typography.bodyStrong, { color: colors.ink }]}
        numberStyle={typography.figureStrong}
      />
      <AnswerButtons answers={answers} />
    </View>
  );
}

// « Non » left and « Oui » right, as in iOS alerts.
function AnswerButtons({ answers }: { readonly answers: ArrivalAnswers }) {
  return (
    <View style={styles.answers}>
      <View style={styles.answer}>
        <PrimaryButton tone="neutral" label={i18n.t('session.plan.arrivalNo')} onPress={answers.onNo} />
      </View>
      <View style={styles.answer}>
        <PrimaryButton label={i18n.t('session.plan.arrivalYes')} onPress={answers.onYes} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.large },
  scrim: { ...StyleSheet.absoluteFill, opacity: 0.4 },
  card: { padding: spacing.large, borderRadius: 20, gap: spacing.small },
  answers: { flexDirection: 'row', gap: spacing.small },
  answer: { flex: 1 },
});
