import { useCallback, useEffect, useMemo, type ReactElement } from 'react';
import { AccessibilityInfo, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ReceiptClient } from '../api/ReceiptClient';
import { RecentTransactions } from './RecentTransactions';
import { MapPanel } from '../components/MapPanel';
import { GarageMap } from './GarageMap';
import type { LotsClient } from '../api/LotsClient';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LotListLoading } from '../components/LotListLoading';
import { LotRow } from '../components/LotRow';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextButton } from '../components/TextButton';
import { formatClockTime } from '../i18n/formatClockTime';
import { formatDistance } from '../i18n/formatDistance';
import { currentLanguage, i18n } from '../i18n/i18n';
import type { DeviceLocationClient } from '../deviceLocation/DeviceLocationClient';
import type { DriverLocation } from '../deviceLocation/locateDriver';
import { NEARBY_RADIUS_METRES, type NearbyLot } from '../lots/nearbyLots';
import type { LotsController, LotsState } from '../lots/useLots';
import type { ReleaseCallbacks } from '../spotHolds/spotHoldRequests';
import type { SpotHoldController } from '../spotHolds/useSpotHold';
import { useColors } from '../theme/useColors';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { LocationNotice } from './LocationNotice';
import { HeldSpotSection } from './HeldSpotSection';
import { LotSpotHold } from './LotSpotHold';
import { useHomeLots } from './useHomeLots';

const NO_LOTS: readonly NearbyLot[] = [];

interface HomeScreenProps {
  readonly receipts?: ReceiptClient | undefined;
  readonly firstName: string;
  readonly lotsClient: LotsClient;
  readonly locationClient: DeviceLocationClient;
  readonly spotHold: SpotHoldController;
}

interface HomeHeaderProps {
  readonly controller: LotsController;
  readonly receipts?: ReceiptClient | undefined;
  readonly firstName: string;
  readonly spotHold: SpotHoldController;
  readonly onRefresh: () => void;
  readonly onRelease: ReleaseCallbacks;
}

interface HomeListProps extends HomeHeaderProps {
  readonly arePlaceholdersVisible: boolean;
}

// A new hold or a release refreshes the list, so the lot's count shows the spot gone or back.
export function HomeScreen({ receipts, firstName, lotsClient, locationClient, spotHold }: HomeScreenProps) {
  const { controller, arePlaceholdersVisible } = useHomeLots(lotsClient, locationClient);
  const refreshByDriver = useHomeRefresh(controller, spotHold);
  const onRelease = useReleaseCallbacks(controller.refresh);
  const colors = useColors();
  const list = <HomeList {...{ receipts, controller, firstName, spotHold, onRelease, arePlaceholdersVisible }} onRefresh={refreshByDriver} />;
  const state = controller.state;
  return <SafeAreaView edges={state.status === 'loaded' ? ['left', 'right'] : ['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.canvas }]}>
    {state.status === 'loaded' ? <MapPanel map={<GarageMap state={state} spotHold={spotHold} refresh={controller.refresh} release={onRelease} />}>
      {list}
    </MapPanel> : list}
  </SafeAreaView>;
}

function HomeList({ receipts, arePlaceholdersVisible, ...header }: HomeListProps) {
  const { controller, spotHold, onRefresh } = header;
  return (
    <FlatList
      data={controller.state.status === 'loaded' ? controller.state.lots : NO_LOTS}
      keyExtractor={({ lot }) => lot.id}
      renderItem={({ item }) => <LotRow nearbyLot={item} action={<LotSpotHold lot={item.lot} spotHold={spotHold} onHeld={controller.refresh} />} />}
      ListHeaderComponent={<HomeHeader {...header} />}
      ListFooterComponent={receipts ? <RecentTransactions client={receipts} /> : undefined}
      ListEmptyComponent={<HomeStateMessage controller={controller} arePlaceholdersVisible={arePlaceholdersVisible} />}
      refreshControl={<RefreshControl refreshing={controller.isRefreshing} onRefresh={onRefresh} />}
      contentContainerStyle={styles.content}
      testID="lot-list"
    />
  );
}

function HomeHeader({ controller, firstName, spotHold, onRefresh, onRelease }: HomeHeaderProps) {
  const colors = useColors();
  return (
    <View>
      <Text style={[typography.bodyStrong, { color: colors.ink }]}>{i18n.t('home.greeting', { firstName })}</Text>
      <ScreenHeader compact
        eyebrow={freshnessStamp(controller.state)}
        title={i18n.t('home.title')}
        action={<TextButton label={i18n.t('home.refresh')} onPress={onRefresh} />}
      />
      <HeldSpotSection spotHold={spotHold} onRelease={onRelease} />
      {controller.state.status === 'loaded' ? <LocationNotice location={controller.state.location} /> : null}
    </View>
  );
}

// A list read retries a hold read that failed; once the hold is known, only the driver's own refresh reads it again
// and clears the problem left by an earlier tap. Returns that refresh.
function useHomeRefresh(controller: LotsController, spotHold: SpotHoldController): () => void {
  const { state, refresh } = controller;
  const { readState, refreshHold, dismissProblem } = spotHold;
  useEffect(() => {
    if (state.status === 'loaded' && readState === 'unknown') {
      refreshHold();
    }
  }, [state, readState, refreshHold]);
  return useCallback(() => {
    dismissProblem();
    refreshHold();
    refresh();
  }, [dismissProblem, refreshHold, refresh]);
}

function useReleaseCallbacks(refresh: () => void): ReleaseCallbacks {
  return useMemo(
    () => ({
      onReleased: () => {
        AccessibilityInfo.announceForAccessibility(i18n.t('spotHold.released'));
        refresh();
      },
      onGone: refresh,
    }),
    [refresh],
  );
}

function freshnessStamp(state: LotsState): string {
  if (state.status !== 'loaded') {
    return '';
  }
  return i18n.t('home.updatedAt', { time: formatClockTime(state.updatedAt, currentLanguage()) });
}

interface HomeStateMessageProps {
  readonly controller: LotsController;
  readonly arePlaceholdersVisible: boolean;
}

function HomeStateMessage({ controller, arePlaceholdersVisible }: HomeStateMessageProps): ReactElement {
  switch (controller.state.status) {
    case 'loading':
      return <LotListLoading arePlaceholdersVisible={arePlaceholdersVisible} />;
    case 'error':
      return <ErrorState onRetry={controller.retry} repeatKey={controller.state.failureCount} />;
    case 'loaded':
      return <EmptyState message={emptyMessage(controller.state.location)} />;
  }
}

function emptyMessage(location: DriverLocation): string {
  if (location.status !== 'located') {
    return i18n.t('home.empty');
  }
  return i18n.t('home.emptyNearby', { radius: formatDistance(NEARBY_RADIUS_METRES, currentLanguage()) });
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screenEdge },
});
