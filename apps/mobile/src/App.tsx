import { StatusBar } from 'expo-status-bar';
import { StripeProvider } from '@stripe/stripe-react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HttpAuthClient } from './api/HttpAuthClient';
import { HttpEntryClient } from './api/HttpEntryClient';
import { HttpLotsClient } from './api/HttpLotsClient';
import { HttpParkingSessionClient } from './api/HttpParkingSessionClient';
import { HttpPaymentMethodClient } from './api/HttpPaymentMethodClient';
import { HttpReceiptClient } from './api/HttpReceiptClient';
import { HttpSpotHoldClient } from './api/HttpSpotHoldClient';
import { HttpVehicleClient } from './api/HttpVehicleClient';
import type { SignedInClients, SignedInSession } from './api/SignedInClients';
import { GOOGLE_IOS_CLIENT_ID } from './auth/googleClient';
import { nativeProviderSignIn } from './auth/nativeProviderSignIn';
import { secureTokenStore } from './auth/TokenStore';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { fileLocationExplanationStore } from './deviceLocation/LocationExplanationStore';
import { ExpoDeviceLocationClient } from './deviceLocation/ExpoDeviceLocationClient';
import { applyLanguage, deviceLanguage } from './i18n/i18n';
import { developerTools } from './dev/loadDeveloperTools';
import { ExpoSpotNotifications } from './notifications/ExpoSpotNotifications';
import { PalierApp } from './PalierApp';
import { BeaconPositioningModule } from './positioning/BeaconPositioningModule';
import { loadBeaconPositioningPort } from './positioning/beaconPositioningPort';
import { positioningModuleOf } from './positioning/CombinedPositioningModule';
import { ParkedSignalQueue, secureQueueStorage } from './parkingSessions/ParkedSignalQueue';
import { PositioningCore } from './positioning/PositioningCore';
import { useAppFonts } from './theme/useAppFonts';
import { loadedTestSignIn, offeredTestSignIn } from './testSignIn/loadTestSignIn';

const LOCAL_API_URL = 'http://localhost:3000';

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? LOCAL_API_URL;
const authClient = new HttpAuthClient({ baseUrl: apiUrl });
const providerSignIn = nativeProviderSignIn(GOOGLE_IOS_CLIENT_ID);
const testSignIn = offeredTestSignIn(loadedTestSignIn, process.env.EXPO_PUBLIC_TEST_SIGN_IN, apiUrl);
// The publishable key comes from the environment; use a test key (pk_test_…) in local and test builds.
const stripePublishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
applyLanguage(deviceLanguage());
const deviceLocationClient = new ExpoDeviceLocationClient();
const spotNotifications = new ExpoSpotNotifications();

function createSignedInClients({ token, onUnauthorized, onConsentRequired }: SignedInSession): SignedInClients {
  return {
    lots: new HttpLotsClient({ baseUrl: apiUrl, token, onUnauthorized }),
    payment: new HttpPaymentMethodClient({ baseUrl: apiUrl, token, onUnauthorized }),
    vehicles: new HttpVehicleClient({ baseUrl: apiUrl, token, onUnauthorized, onConsentRequired }),
    entry: new HttpEntryClient({ baseUrl: apiUrl, token, onUnauthorized, onConsentRequired }),
    parkingSession: new HttpParkingSessionClient({ baseUrl: apiUrl, token, onUnauthorized, onConsentRequired }),
    spotHold: new HttpSpotHoldClient({ baseUrl: apiUrl, token, onUnauthorized, onConsentRequired }),
    receipts: new HttpReceiptClient({ baseUrl: apiUrl, token, onUnauthorized, onConsentRequired }),
    location: deviceLocationClient,
    backgroundLocation: deviceLocationClient,
    locationExplanation: fileLocationExplanationStore(),
    notifications: spotNotifications,
  };
}

const beaconPort = loadBeaconPositioningPort();
const beaconModule = beaconPort === null ? null : new BeaconPositioningModule(beaconPort);
const positioningCore = new PositioningCore(positioningModuleOf([beaconModule, developerTools?.module ?? null]));
const parkedSignals = new ParkedSignalQueue(secureQueueStorage);
const developerEntry = developerTools?.bind(positioningCore);

const palierApp = (
  <StripeProvider publishableKey={stripePublishableKey}>
    <PalierApp
      authClient={authClient}
      tokenStore={secureTokenStore}
      providerSignIn={providerSignIn}
      testSignIn={testSignIn}
      createSignedInClients={createSignedInClients}
      developerEntry={developerEntry}
      positioning={positioningCore}
      parkedSignals={parkedSignals}
    />
  </StripeProvider>
);

export function App() {
  if (!useAppFonts()) {
    return null;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <AppErrorBoundary>{palierApp}</AppErrorBoundary>
    </SafeAreaProvider>
  );
}
