import type { GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useDriverPosition } from '../deviceLocation/useDriverPosition';
import { formatDistance } from '../i18n/formatDistance';
import { currentLanguage, i18n } from '../i18n/i18n';
import { driveRouteTo, type DriveRoute } from '../lotMaps/driveRoute';
import type { PlanePoint } from '../lotMaps/geoProjection';
import { isOnPlan, planOf, type LotPlan } from '../lotMaps/lotPlan';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { useColors } from '../theme/useColors';
import { LotPlanView } from './lotPlan/LotPlanView';

// The plan takes most of the screen: the driver glances at it while driving slowly through the lot.
const PLAN_SCREEN_SHARE = 0.62;

interface LotMapGuideProps {
  readonly lotMap: LotMap;
  readonly spot: MapSpot;
}

// Decision 064: an outdoor lot is guided by the phone's GPS on a flat plan of the lot, the route drawn along the lanes.
export function LotMapGuide({ lotMap, spot }: LotMapGuideProps) {
  const driver = useDriverPosition();
  const plan = useMemo(() => planOf(lotMap), [lotMap]);
  const route = useMemo(() => driveRouteTo(lotMap, spot, driver), [lotMap, spot, driver]);
  return (
    <View style={styles.group}>
      <LotPlanView
        plan={plan}
        scale={usePlanScale(plan)}
        assigned={spot.number}
        route={route === null ? null : route.path.map(plan.toPlan)}
        driver={driverOnPlan(plan, driver)}
        accessibilityLabel={i18n.t('session.lotMap.label', { spot: spot.number })}
      />
      <RouteCaption route={route} spotNumber={spot.number} />
    </View>
  );
}

function usePlanScale(plan: LotPlan): number {
  const { width, height } = useWindowDimensions();
  return Math.min((width - spacing.screenEdge * 2) / plan.width, (height * PLAN_SCREEN_SHARE) / plan.height);
}

function driverOnPlan(plan: LotPlan, driver: GeoPosition | null): PlanePoint | null {
  const point = driver === null ? null : plan.toPlan(driver);
  return point !== null && isOnPlan(plan, point) ? point : null;
}

function RouteCaption({ route, spotNumber }: { readonly route: DriveRoute | null; readonly spotNumber: string }) {
  const colors = useColors();
  const offLot = route?.offLotMeters ?? null;
  return (
    <View>
      {offLot === null ? null : (
        <Text style={[typography.body, { color: colors.ink }]}>{i18n.t('session.lotMap.offLot', { distance: formatDistance(offLot, currentLanguage()) })}</Text>
      )}
      <Text style={[typography.body, { color: colors.muted }]}>{routeSentence(route, spotNumber)}</Text>
    </View>
  );
}

function routeSentence(route: DriveRoute | null, spotNumber: string): string {
  if (route === null) {
    return i18n.t('session.lotMap.noRoute', { spot: spotNumber });
  }
  const distance = formatDistance(route.meters, currentLanguage());
  return i18n.t(route.startsAtEntrance ? 'session.lotMap.routeFromEntrance' : 'session.lotMap.route', { distance });
}

const styles = StyleSheet.create({ group: { gap: spacing.small } });
