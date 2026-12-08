import type { AssignedSpot, CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import { StyleSheet, Text, View } from 'react-native';
import { SpotNumberText } from '../components/SpotNumberText';
import { useAnnouncement } from '../components/useAnnouncement';
import { i18n } from '../i18n/i18n';
import { aisleSentence } from '../parkingSessions/parkingGuidance';
import { planGeometryOf } from '../parkingSessions/planGeometry';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { LevelPlanDrawing } from './LevelPlanDrawing';

interface ParkingGuidanceProps {
  readonly session: CurrentParkingSession;
  readonly currentAisle: PlanAisle | null;
}

// The sentence guides without the drawing, so it shows even for a level the operator has not drawn.
export function ParkingGuidance({ session, currentAisle }: ParkingGuidanceProps) {
  const sentence = currentAisle === null ? null : aisleSentence(session.spot, currentAisle);
  useAnnouncement(sentence);
  const geometry = planGeometryOf(session.levelPlan?.aisles ?? []);
  return (
    <View style={styles.group}>
      <GuidanceSentence spot={session.spot} currentAisle={currentAisle} sentence={sentence} />
      {geometry === null ? null : <LevelPlanDrawing geometry={geometry} spot={session.spot} currentAisle={currentAisle} />}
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
