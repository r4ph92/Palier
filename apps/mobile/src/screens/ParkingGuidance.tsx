import type { AssignedSpot, CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { SpotNumberText } from '../components/SpotNumberText';
import { TextButton } from '../components/TextButton';
import { useAnnouncement } from '../components/useAnnouncement';
import { unbrokenSpotNumber } from '../spots/spotNumber';
import { i18n } from '../i18n/i18n';
import { aisleSentence } from '../parkingSessions/parkingGuidance';
import { planGeometryOf } from '../parkingSessions/planGeometry';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { LevelPlanDrawing } from './LevelPlanDrawing';

export interface ArrivalAnswers {
  readonly onYes: () => void;
  readonly onNo: () => void;
}

interface ParkingGuidanceProps {
  readonly session: CurrentParkingSession;
  readonly currentAisle: PlanAisle | null;
  // Null once the driver answered the arrival question for this session.
  readonly arrival?: ArrivalAnswers | null;
}

// The sentence guides without the drawing, so it shows even for a level the operator has not drawn.
export function ParkingGuidance({ session, currentAisle, arrival = null }: ParkingGuidanceProps) {
  const sentence = currentAisle === null ? null : aisleSentence(session.spot, currentAisle);
  useAnnouncement(sentence);
  const geometry = planGeometryOf(session.levelPlan?.aisles ?? []);
  // Palier refuses the parked signal before the loop confirmed the entry, so the question waits for it (decision 019).
  const isAsking = arrival !== null && session.state === 'ENTRY_CONFIRMED' && currentAisle !== null && currentAisle.code === session.spot.aisleCode;
  return (
    <View style={styles.group}>
      <GuidanceSentence spot={session.spot} currentAisle={currentAisle} sentence={sentence} />
      {isAsking ? <ArrivalQuestion spot={session.spot} answers={arrival} /> : null}
      {geometry === null ? null : <LevelPlanDrawing geometry={geometry} spot={session.spot} currentAisle={currentAisle} />}
    </View>
  );
}

// Asked above the plan, which would push it below the screen, once a beacon places the driver in the assigned aisle; « Oui » sends the parked signal, « Non » only closes it.
// Queued after the guidance sentence, which appears with it.
function ArrivalQuestion({ spot, answers }: { readonly spot: AssignedSpot; readonly answers: ArrivalAnswers }) {
  const colors = useColors();
  useAnnouncement(i18n.t('session.plan.arrivalLead') + unbrokenSpotNumber(spot) + i18n.t('session.plan.arrivalTrail'), 0, { queued: true });
  return (
    <View style={styles.group}>
      <SpotNumberText
        spot={spot}
        lead={i18n.t('session.plan.arrivalLead')}
        trail={i18n.t('session.plan.arrivalTrail')}
        style={[typography.bodyStrong, { color: colors.ink }]}
        numberStyle={typography.figureStrong}
      />
      <PrimaryButton label={i18n.t('session.plan.arrivalYes')} onPress={answers.onYes} />
      <TextButton label={i18n.t('session.plan.arrivalNo')} align="start" onPress={answers.onNo} />
    </View>
  );
}

interface GuidanceSentenceProps {
  readonly spot: AssignedSpot;
  readonly currentAisle: PlanAisle | null;
  readonly sentence: string | null;
}

// Shows what aisleSentence announces, split so the spot number can be set in mono.
function GuidanceSentence({ spot, currentAisle, sentence }: GuidanceSentenceProps) {
  const colors = useColors();
  if (currentAisle === null) {
    return <SpotSentence spot={spot} lead={i18n.t('session.plan.goToLead', { aisle: spot.aisleCode })} />;
  }
  if (currentAisle.code === spot.aisleCode) {
    return <SpotSentence spot={spot} lead={i18n.t('session.plan.rightAisleLead')} />;
  }
  return <Text style={[typography.bodyStrong, { color: colors.ink }]}>{sentence}</Text>;
}

// The spot number is a figure inside the sentence, in mono (docs/design.md, gesture 3).
function SpotSentence({ spot, lead }: { readonly spot: AssignedSpot; readonly lead: string }) {
  const colors = useColors();
  return (
    <SpotNumberText
      spot={spot}
      lead={lead}
      style={[typography.bodyStrong, { color: colors.ink }]}
      numberStyle={typography.figureStrong}
    />
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.medium },
});
