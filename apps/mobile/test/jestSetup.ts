// The Stripe SDK needs its native module; tests use the mock it ships instead.
jest.mock('@stripe/stripe-react-native', () => jest.requireActual('@stripe/stripe-react-native/jest/mock.js'));

jest.mock('react-native-maps', () => ({ __esModule: true, default: 'MapView', Marker: 'MapMarker' }));
jest.mock('expo-camera', () => ({
  CameraView: (props: object) => jest.requireActual('react').createElement('CameraView', props),
  useCameraPermissions: jest.fn(() => [{ status: 'denied', granted: false }, jest.fn(), jest.fn(async () => undefined)]),
}));
