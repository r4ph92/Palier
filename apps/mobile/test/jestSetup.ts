// The Stripe SDK needs its native module; tests use the mock it ships instead.
jest.mock('@stripe/stripe-react-native', () => jest.requireActual('@stripe/stripe-react-native/jest/mock.js'));

jest.mock('react-native-maps', () => ({ __esModule: true, default: 'MapView', Marker: 'MapMarker', Polygon: 'MapPolygon', Polyline: 'MapPolyline' }));
jest.mock('expo-camera', () => ({
  CameraView: (props: object) => jest.requireActual('react').createElement('CameraView', props),
  useCameraPermissions: jest.fn(() => [{ status: 'denied', granted: false }, jest.fn(), jest.fn(async () => undefined)]),
}));

// Native identity buttons draw their provider assets on iOS. Exercise their press handlers in Jest.
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('expo-apple-authentication'),
  AppleAuthenticationButton: jest.requireActual('react-native').Pressable,
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSigninButton: Object.assign(
    (props: object) => jest.requireActual('react').createElement(jest.requireActual('react-native').Pressable, props),
    { Size: { Wide: 2 } },
  ),
}));
