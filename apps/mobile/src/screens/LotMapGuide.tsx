import type { GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, type UserLocationChangeEvent } from 'react-native-maps';
import { formatDistance } from '../i18n/formatDistance';
import { currentLanguage, i18n } from '../i18n/i18n';
import { driveRouteTo, type DriveRoute } from '../lotMaps/driveRoute';
import { centerOf, regionAround } from '../lotMaps/mapRegion';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { useColors } from '../theme/useColors';

// The map takes most of the screen: the driver glances at it while driving slowly through the lot.
const MAP_SCREEN_SHARE = 0.6;
const ROUTE_WIDTH = 6;
const SPOT_FILL_ALPHA = '66';
const CARD_RADIUS = 20;
const LABEL_RADIUS = 8;

interface LotMapGuideProps {
  readonly lotMap: LotMap;
  readonly spot: MapSpot;
}

// Decision 064: an outdoor lot is guided by the phone's GPS on a satellite map, the route drawn along the lanes.
export function LotMapGuide({ lotMap, spot }: LotMapGuideProps) {
  const [driver, setDriver] = useState<GeoPosition | null>(null);
  const route = useMemo(() => driveRouteTo(lotMap, spot, driver), [lotMap, spot, driver]);
  return (
    <View style={styles.group}>
      <GuideMap lotMap={lotMap} spot={spot} route={route} onDriverMoved={setDriver} />
      <RouteCaption route={route} spotNumber={spot.number} />
    </View>
  );
}

interface GuideMapProps extends LotMapGuideProps {
  readonly route: DriveRoute | null;
  readonly onDriverMoved: (driver: GeoPosition | null) => void;
}

function GuideMap({ lotMap, spot, route, onDriverMoved }: GuideMapProps) {
  const { height } = useWindowDimensions();
  const colors = useColors();
  const region = useMemo(() => regionAround(lotMap.spots), [lotMap]);
  return (
    <MapView
      testID="LotMap"
      style={[styles.map, { height: height * MAP_SCREEN_SHARE, borderColor: colors.line }]}
      mapType="satellite"
      initialRegion={region}
      showsUserLocation
      onUserLocationChange={(event) => onDriverMoved(positionOf(event))}
      accessibilityLabel={i18n.t('session.lotMap.label', { spot: spot.number })}
    >
      <SpotShapes spots={lotMap.spots} assigned={spot.number} />
      {route === null ? null : <Polyline testID="DriveRoute" coordinates={[...route.path]} strokeColor={colors.accent} strokeWidth={ROUTE_WIDTH} />}
      <SpotLabel spot={spot} />
    </MapView>
  );
}

function positionOf(event: UserLocationChangeEvent): GeoPosition | null {
  const coordinate = event.nativeEvent.coordinate;
  return coordinate === undefined ? null : { latitude: coordinate.latitude, longitude: coordinate.longitude };
}

// Memoised: the driver's position changes every second, the spots do not.
const SpotShapes = memo(function SpotShapes({ spots, assigned }: { readonly spots: readonly MapSpot[]; readonly assigned: string }) {
  const colors = useColors();
  return spots.map((spot) => {
    const isAssigned = spot.number === assigned;
    const fill = isAssigned ? colors.accent : `${spot.isFree ? colors.free : colors.danger}${SPOT_FILL_ALPHA}`;
    return (
      <Polygon
        key={spot.number}
        testID={`MapSpot-${spot.number}`}
        coordinates={[...spot.corners]}
        fillColor={fill}
        strokeColor={isAssigned ? colors.surface : fill}
        strokeWidth={isAssigned ? 2 : 1}
        zIndex={isAssigned ? 1 : 0}
      />
    );
  });
});

function SpotLabel({ spot }: { readonly spot: MapSpot }) {
  const colors = useColors();
  return (
    <Marker coordinate={centerOf(spot)} anchor={{ x: 0.5, y: 1.4 }} zIndex={2}>
      <View style={[styles.label, { backgroundColor: colors.accent }]}>
        <Text style={[typography.figureStrong, { color: colors.onAccent }]}>{spot.number}</Text>
      </View>
    </Marker>
  );
}

function RouteCaption({ route, spotNumber }: { readonly route: DriveRoute | null; readonly spotNumber: string }) {
  const colors = useColors();
  return <Text style={[typography.body, { color: colors.muted }]}>{routeSentence(route, spotNumber)}</Text>;
}

function routeSentence(route: DriveRoute | null, spotNumber: string): string {
  if (route === null) {
    return i18n.t('session.lotMap.noRoute', { spot: spotNumber });
  }
  const distance = formatDistance(route.meters, currentLanguage());
  return i18n.t(route.startsAtEntrance ? 'session.lotMap.routeFromEntrance' : 'session.lotMap.route', { distance });
}

const styles = StyleSheet.create({
  group: { gap: spacing.small },
  map: { width: '100%', borderRadius: CARD_RADIUS, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  label: { paddingHorizontal: spacing.small, paddingVertical: spacing.extraSmall, borderRadius: LABEL_RADIUS },
});
