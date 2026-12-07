import type { ExpoConfig } from 'expo/config';

const LOCATION_REASON_FR = 'Palier lit votre position sur l’appareil pour trier les stationnements par distance. Elle n’est jamais envoyée.';
const LOCATION_REASON_EN = 'Palier reads your position on the device to sort parking lots by distance. It is never sent.';

const LOCATION_ALWAYS_REASON_FR =
  'Palier reste active 2 à 3 minutes après votre scan pour détecter la place où vous vous garez. Votre position n’est jamais envoyée.';
const LOCATION_ALWAYS_REASON_EN =
  'Palier stays active for 2 to 3 minutes after your scan to detect the spot where you park. Your position is never sent.';

// iOS asks for the camera when the scan tab opens; without it the QR is typed instead.
const CAMERA_REASON_FR = 'Palier utilise la caméra pour lire le QR de la borne à l’entrée du stationnement.';
const CAMERA_REASON_EN = 'Palier uses the camera to read the terminal’s QR at the parking entrance.';

const FACE_ID_REASON_FR = 'Déverrouillez votre session Palier avec Face ID.';
const FACE_ID_REASON_EN = 'Unlock your Palier session with Face ID.';

// Google sends the person back through this scheme: the iOS client id in src/auth/googleClient.ts, reversed.
const GOOGLE_IOS_URL_SCHEME = 'com.googleusercontent.apps.29475020077-emjaqt9c511qjl4obbdqu6lsqa3o0uj0';

const config: ExpoConfig = {
  name: 'Palier',
  slug: 'palier',
  owner: 'paliers-team',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  platforms: ['ios'],
  ios: {
    bundleIdentifier: 'ca.palier.app',
    supportsTablet: false,
    // Needs the Sign in with Apple capability on the App ID ca.palier.app.
    usesAppleSignIn: true,
    infoPlist: { NSCameraUsageDescription: CAMERA_REASON_FR },
  },
  locales: {
    fr: { NSLocationWhenInUseUsageDescription: LOCATION_REASON_FR, NSLocationAlwaysAndWhenInUseUsageDescription: LOCATION_ALWAYS_REASON_FR, NSCameraUsageDescription: CAMERA_REASON_FR, NSFaceIDUsageDescription: FACE_ID_REASON_FR },
    en: { NSLocationWhenInUseUsageDescription: LOCATION_REASON_EN, NSLocationAlwaysAndWhenInUseUsageDescription: LOCATION_ALWAYS_REASON_EN, NSCameraUsageDescription: CAMERA_REASON_EN, NSFaceIDUsageDescription: FACE_ID_REASON_EN },
  },
  plugins: [
    'expo-status-bar',
    'expo-localization',
    'expo-font',
    'expo-apple-authentication',
    ['expo-camera', { cameraPermission: CAMERA_REASON_FR, recordAudioAndroid: false }],
    ['expo-secure-store', { faceIDPermission: FACE_ID_REASON_FR }],
    ['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }],
    // Local notifications only (decision 056): no APNs entitlement, so no push capability on the App ID.
    ['expo-notifications', { enableRemoteNotifications: false }],
    // Stripe's iOS SDK comes through Swift Package Manager, which needs dynamic frameworks.
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
    [
      'expo-location',
      {
        locationWhenInUsePermission: LOCATION_REASON_FR,
        locationAlwaysAndWhenInUsePermission: LOCATION_ALWAYS_REASON_FR,
        locationAlwaysPermission: false,
        isIosBackgroundLocationEnabled: true,
      },
    ],
  ],
  extra: {
    eas: { projectId: 'd3d2d7af-d2e3-46e6-892c-e52e6ff905ad' },
  },
};

export default config;
