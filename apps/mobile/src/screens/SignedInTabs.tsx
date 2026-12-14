import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { i18n } from '../i18n/i18n';
import { useColors } from '../theme/useColors';
import { useReducedMotion } from '../theme/useReducedMotion';
import { Animated, Pressable, Text, StyleSheet, View } from 'react-native';
import type { SignedInClients } from '../api/SignedInClients';
import { rememberingAnswer } from '../deviceLocation/LocationExplanationStore';
import { TabBar, type Tab } from '../components/TabBar';
import { usePendingEntryWatch, type PendingEntryWatch } from '../entries/usePendingEntryWatch';
import { useTabs, type TabsController } from '../navigation/useTabs';
import { useCurrentParkingSession, type CurrentParkingSessionController } from '../parkingSessions/useCurrentParkingSession';
import { useExitByBeacon, type ExitByBeacon } from '../parkingSessions/useExitByBeacon';
import { useParkedPresumption } from '../parkingSessions/useParkedPresumption';
import { useParkedSignalBanner } from '../parkingSessions/useParkedSignalBanner';
import { useAisleFollower } from '../positioning/useAisleFollower';
import { useSpotHold, type SpotHoldController } from '../spotHolds/useSpotHold';
import { AccountTab } from './AccountTab';
import { AutomaticDetectionNotice } from './AutomaticDetectionNotice';
import type { CorrectionRequest } from './CorrectSpot';
import type { DeviceTools } from './DeviceTools';
import { HomeScreen } from './HomeScreen';
import { ParkedSignalNotice } from './ParkedSignalNotice';
import { ScannerGate } from './ScannerGate';
import { ScanTab, scanTabLabels } from './ScanTab';
import { useNotificationCorrection } from './useNotificationCorrection';
import { useParkingGuidance } from './useParkingGuidance';

interface SignedInTabsProps {
  readonly firstName: string;
  readonly clients: SignedInClients;
  readonly device: DeviceTools;
  readonly onSignOut: () => void;
}

type ScanTabActions = Pick<ComponentProps<typeof ScanTab>, 'entryClient' | 'parkingSessionClient' | 'receiptClient' | 'onAddPlate' | 'onAddCard'>;

interface TabScreensWithSession {
  readonly currentSession: ReturnType<typeof useCurrentParkingSession>;
  readonly screens: TabScreens;
  readonly overlay: ReactNode;
}

interface TabScreens {
  readonly home: ComponentProps<typeof HomeScreen>;
  readonly scan: ComponentProps<typeof ScanTab>;
  readonly account: ComponentProps<typeof AccountTab>;
}

// The current session and the spot hold are read here, above the tabs, so a relaunch finds them before any tab is opened;
// the lot list reads the hold again with every list.
export function SignedInTabs(props: SignedInTabsProps) {
  const tabs = useTabs();
  const { currentSession, screens, overlay } = useTabScreens(props, tabs);
  const colors = useColors();
  const scanner = tabs.tab === 'scan' && currentSession.state.status !== 'current';
  const progress = useTabTransition(tabs.tab);
  return (
    <View style={[styles.app, { backgroundColor: colors.canvas }]}>
      {scanner && <SafeAreaView edges={['top']}><Pressable accessibilityRole="button" accessibilityLabel={i18n.t('arrival.close')} style={styles.close} onPress={() => tabs.selectTab('lots')}><Text style={{ color: colors.ink, fontSize: 30 }}>×</Text></Pressable></SafeAreaView>}
      <Animated.View style={[styles.app, { opacity: progress }]}>
        <TabContent tab={tabs.tab} {...screens} />
      </Animated.View>
      <TabBar selected={tabs.tab} onSelect={tabs.selectTab} labels={scanTabLabels(currentSession.state)} />
      {overlay}
    </View>
  );
}

function useTabTransition(tab: Tab) {
  const [progress] = useState(() => new Animated.Value(1));
  const previous = useRef(tab);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    const changed = tab !== previous.current;
    previous.current = tab;
    if (reduceMotion || !changed) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0.7);
    const fade = Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [progress, reduceMotion, tab]);
  return progress;
}

function signOutForgettingWalks(device: DeviceTools, onSignOut: () => void): void {
  void device.parkedSignals.clear();
  onSignOut();
}

function useTabScreens({ firstName, clients, device, onSignOut }: SignedInTabsProps, tabs: TabsController): TabScreensWithSession {
  const currentSession = useCurrentParkingSession(clients.parkingSession, tabs.openScanUnlessChosen);
  const spotHold = useSpotHold(clients.spotHold);
  const pendingEntry = usePendingEntryAndHold(clients, currentSession, spotHold);
  const gateScanner = useScannerGate(clients);
  const { beaconExit, overlay, ...sessionAside } = useSessionGuidance({ device, clients }, { currentSession, pendingEntry }, () => tabs.selectTab('scan'));
  const screens: TabScreens = {
    home: { firstName, receipts: clients.receipts, lotsClient: clients.lots, locationClient: clients.location, spotHold },
    scan: {
      ...scanTabActions(clients, tabs),
      gateScanner,
      currentSession,
      pendingEntry,
      beaconExit,
      aside: { detectionNotice: <AutomaticDetectionNotice location={clients.backgroundLocation} />, ...sessionAside },
    },
    account: { firstName, page: tabs.accountPage, clients, developerEntry: device.developerEntry, onPageChange: tabs.setAccountPage, onSignOut: () => signOutForgettingWalks(device, onSignOut) },
  };
  return { currentSession, screens, overlay };
}

// A cancelled entry gives the driver her hold back, so the hold is read again when an entry settles, not only when a scan ends.
function usePendingEntryAndHold(clients: SignedInClients, currentSession: CurrentParkingSessionController, spotHold: SpotHoldController) {
  const onSettled = () => {
    currentSession.refresh();
    spotHold.refreshHold();
  };
  return usePendingEntryWatch(clients.entry, { onSettled, onSubmissionEnded: spotHold.refreshHold });
}

interface SessionGuidance {
  readonly guidance: ReactNode;
  readonly overlay: ReactNode;
  readonly beaconExit: ExitByBeacon;
  readonly correctionRequest: CorrectionRequest | null;
}

interface SessionEntry {
  readonly currentSession: CurrentParkingSessionController;
  // Names the session whose barrier opened in this run of the app, if any.
  readonly pendingEntry: Pick<PendingEntryWatch, 'followed'>;
}

// The aisle, the walk away, the arrival question and a tapped notification are followed above the tabs too, so a driver on another tab never misses them.
function useSessionGuidance(
  { device, clients }: Pick<SignedInTabsProps, 'device' | 'clients'>,
  { currentSession, pendingEntry }: SessionEntry,
  openSession: () => void,
): SessionGuidance {
  const { state, refresh } = currentSession;
  const session = state.status === 'current' ? state.session : null;
  const aisles = useAisleFollower(device.positioning, session);
  const confirmParked = useParkedPresumption({ positioning: device.positioning, client: clients.parkingSession, aisles, queue: device.parkedSignals, notifications: clients.notifications }, session, refresh);
  const banner = useParkedSignalBanner(device.parkedSignals, device.positioning.connectivity);
  const { guidance, overlay } = useParkingGuidance({ positioning: device.positioning, aisles, confirmParked }, session, pendingEntry.followed?.sessionId ?? null);
  const beaconExit = useExitByBeacon({ positioning: device.positioning, sessions: clients.parkingSession, receipts: clients.receipts }, currentSession);
  const correctionRequest = useNotificationCorrection(clients.notifications, openSession);
  return { guidance: <GuidanceWithNotice banner={banner} guidance={guidance} />, overlay, beaconExit, correctionRequest };
}

function GuidanceWithNotice({ banner, guidance }: { readonly banner: ComponentProps<typeof ParkedSignalNotice>['banner']; readonly guidance: ReactNode }) {
  return (
    <>
      <ParkedSignalNotice banner={banner} />
      {guidance}
    </>
  );
}

function scanTabActions(clients: SignedInClients, tabs: TabsController): ScanTabActions {
  return {
    entryClient: clients.entry,
    parkingSessionClient: clients.parkingSession,
    receiptClient: clients.receipts,
    onAddPlate: () => tabs.openAccountPage('vehicles'),
    onAddCard: () => tabs.openAccountPage('payment'),
  };
}

// The answer is remembered here, above the tabs, so a flag that could not be saved is not asked again on a tab switch.
function useScannerGate({ locationExplanation, backgroundLocation, notifications }: SignedInClients): (scanner: ReactElement) => ReactElement {
  const store = useMemo(() => rememberingAnswer(locationExplanation), [locationExplanation]);
  return useCallback(
    (scanner) => (
      <ScannerGate store={store} location={backgroundLocation} notifications={notifications}>
        {scanner}
      </ScannerGate>
    ),
    [store, backgroundLocation, notifications],
  );
}

interface TabContentProps extends TabScreens {
  readonly tab: Tab;
}

function TabContent({ tab, home, scan, account }: TabContentProps) {
  switch (tab) {
    case 'lots':
      return <HomeScreen {...home} />;
    case 'scan':
      return <ScanTab {...scan} />;
    case 'account':
      return <AccountTab {...account} />;
  }
}

const styles = StyleSheet.create({
  close: { minWidth: 48, minHeight: 48, marginLeft: 12, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  app: { flex: 1 },
});
