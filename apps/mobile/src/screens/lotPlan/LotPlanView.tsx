import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlanePoint } from '../../lotMaps/geoProjection';
import type { LotPlan, PlanSpot } from '../../lotMaps/lotPlan';
import { i18n } from '../../i18n/i18n';
import { fontFamilies, spacing, type ColorTokens } from '../../theme/tokens';
import { useColors } from '../../theme/useColors';
import { PlanSegment } from './PlanSegment';

const LANE_WIDTH_METERS = 6;
const ROUTE_THICKNESS = 5;
const DOT_SIZE = 16;
const LABEL_SHARE_OF_SPOT = 0.6;
const LARGEST_LABEL = 9;
const SPOT_FILL_ALPHA = '40';
const ASSIGNED_BORDER = 2;
const MARK_GAP = 12;
const CARD_RADIUS = 20;

export interface LotPlanViewProps {
  readonly plan: LotPlan;
  readonly scale: number;
  readonly assigned: string;
  readonly route: readonly PlanePoint[] | null;
  readonly driver: PlanePoint | null;
  readonly accessibilityLabel: string;
}

// Decision 064, drawn like an indoor parking guide: grey ground, white lanes, every spot a numbered cell, no imagery.
export function LotPlanView({ plan, scale, assigned, route, driver, accessibilityLabel }: LotPlanViewProps) {
  const colors = useColors();
  const size = { width: plan.width * scale, height: plan.height * scale };
  return (
    <View testID="LotMap" accessible accessibilityLabel={accessibilityLabel} style={[styles.card, size, { backgroundColor: colors.sunken, borderColor: colors.line }]}>
      <PlanLanes plan={plan} scale={scale} />
      <PlanSpots spots={plan.spots} scale={scale} assigned={assigned} />
      {route === null ? null : <RouteStroke path={route} scale={scale} />}
      <EntranceMark point={plan.entrance} scale={scale} />
      {driver === null ? null : <DriverDot point={driver} scale={scale} />}
    </View>
  );
}

const PlanLanes = memo(function PlanLanes({ plan, scale }: { readonly plan: LotPlan; readonly scale: number }) {
  const colors = useColors();
  return plan.lanes.map(({ from, to }, index) => (
    <PlanSegment key={index} from={from} to={to} scale={scale} thickness={LANE_WIDTH_METERS * scale} color={colors.surface} />
  ));
});

interface PlanSpotsProps {
  readonly spots: readonly PlanSpot[];
  readonly scale: number;
  readonly assigned: string;
}

// Memoised: the driver's position changes every second, the spots do not.
const PlanSpots = memo(function PlanSpots({ spots, scale, assigned }: PlanSpotsProps) {
  return spots.map((spot) => <SpotCell key={spot.number} spot={spot} scale={scale} isAssigned={spot.number === assigned} />);
});

function SpotCell({ spot, scale, isAssigned }: { readonly spot: PlanSpot; readonly scale: number; readonly isAssigned: boolean }) {
  const colors = useColors();
  const { left, top, width, height } = spot.rectangle;
  const box = { left: left * scale, top: top * scale, width: width * scale, height: height * scale };
  const fontSize = Math.min(LARGEST_LABEL, Math.min(box.width, box.height) * LABEL_SHARE_OF_SPOT);
  const label = { fontSize, fontFamily: isAssigned ? fontFamilies.textSemiBold : fontFamilies.text, color: isAssigned ? colors.onAccent : colors.ink };
  return (
    <View testID={`MapSpot-${spot.number}`} style={[styles.cell, box, cellColors(colors, spot.isFree, isAssigned)]}>
      <Text allowFontScaling={false} numberOfLines={1} style={label}>
        {spot.number}
      </Text>
    </View>
  );
}

function cellColors(colors: ColorTokens, isFree: boolean, isAssigned: boolean) {
  if (isAssigned) {
    return { backgroundColor: colors.accent, borderColor: colors.ink, borderWidth: ASSIGNED_BORDER, zIndex: 1 };
  }
  const tone = isFree ? colors.free : colors.danger;
  return { backgroundColor: `${tone}${SPOT_FILL_ALPHA}`, borderColor: tone };
}

function RouteStroke({ path, scale }: { readonly path: readonly PlanePoint[]; readonly scale: number }) {
  const colors = useColors();
  return (
    <View testID="DriveRoute" style={StyleSheet.absoluteFill} pointerEvents="none">
      {path.slice(1).map((point, index) => (
        <PlanSegment key={index} from={path[index] ?? point} to={point} scale={scale} thickness={ROUTE_THICKNESS} color={colors.accent} />
      ))}
    </View>
  );
}

function EntranceMark({ point, scale }: { readonly point: PlanePoint; readonly scale: number }) {
  const colors = useColors();
  return (
    <View style={[styles.mark, { left: point.x * scale + MARK_GAP, top: point.y * scale, backgroundColor: colors.ink }]}>
      <Text allowFontScaling={false} style={[styles.markText, { color: colors.onInk }]}>
        {i18n.t('session.lotMap.entrance')}
      </Text>
    </View>
  );
}

function DriverDot({ point, scale }: { readonly point: PlanePoint; readonly scale: number }) {
  const colors = useColors();
  const position = { left: point.x * scale - DOT_SIZE / 2, top: point.y * scale - DOT_SIZE / 2 };
  return <View testID="DriverDot" style={[styles.dot, position, { backgroundColor: colors.here, borderColor: colors.surface }]} />;
}

const styles = StyleSheet.create({
  card: { alignSelf: 'center', borderRadius: CARD_RADIUS, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  mark: { position: 'absolute', paddingHorizontal: spacing.extraSmall, borderRadius: spacing.extraSmall, transform: [{ translateY: 4 }] },
  markText: { fontSize: 10, fontFamily: fontFamilies.textSemiBold },
  dot: { position: 'absolute', width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2, borderWidth: 3 },
});
