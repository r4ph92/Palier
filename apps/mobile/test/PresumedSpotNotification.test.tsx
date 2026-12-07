import { act, screen, userEvent } from '@testing-library/react-native';
import { AppState } from 'react-native';
import type { SupportedLanguage } from '../src/i18n/i18n';
import { FakeParkingSessionClient, julieAtParkingDemo } from './fakeParkingSessionClient';
import { FakeSpotNotifications } from './fakeSpotNotifications';
import { signInAndOpenScanner, TITLE_FR } from './locationExplanationHarness';
import { positioningRig } from './positioningRig';
import { renderPalierApp, signedInJulie } from './renderPalierApp';
import { asSeen, visibleText } from './visibleText';
import { advance, PARKED_IN_A1 } from './walkAwayRig';
import { CORRECTED_SPOT_NUMBER, NOT_MY_SPOT } from './whereParkedRig';

const NOTICE_FR = 'Garé en A-1 — Ailleurs ? Touchez pour corriger.';
const NOTICE_EN = 'Parked in A-1 — Somewhere else? Tap to correct.';
const AISLE_A_MINOR = 1;
const TEN_MINUTES = 10 * 60 * 1000;

// Julie's entry is confirmed in A-1; the test sends the signals and reads what the notifications received.
async function julieEnteredInA1(language: SupportedLanguage = 'fr') {
  const rig = positioningRig();
  const parkingSession = new FakeParkingSessionClient(julieAtParkingDemo());
  const notifications = new FakeSpotNotifications();
  await renderPalierApp({ ...signedInJulie(), testSignIn: null, language, positioning: rig.core, clients: () => ({ parkingSession, notifications }) });
  await screen.findByRole('tab', { name: 'Session', selected: true });
  const walkAway = () => act(async () => rig.simulator.detectParked('high'));
  const enterAisle = (minor: number) => act(async () => rig.simulator.enterAisle(minor));
  const tap = (sessionId: string) => act(async () => notifications.tap(sessionId));
  return { parkingSession, notifications, walkAway, enterAisle, tap };
}

// The React Native mock leaves currentState a function; the app reads it as the status iOS reports.
const mockedCurrentState = Object.getOwnPropertyDescriptor(AppState, 'currentState');

function appIs(state: 'active' | 'background'): void {
  Object.defineProperty(AppState, 'currentState', { value: state, configurable: true, writable: true });
}

function restoreAppState(): void {
  if (mockedCurrentState !== undefined) {
    Object.defineProperty(AppState, 'currentState', mockedCurrentState);
  }
}

function shownTexts(notifications: FakeSpotNotifications): string[] {
  return notifications.shown.map((notice) => asSeen(notice.text));
}

describe('the presumed spot on the lock screen (story #25)', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 5) }));
  afterEach(() => {
    jest.useRealTimers();
    restoreAppState();
  });

  it('shows « Garé en A-1 — Ailleurs ? » once when the spot is presumed with no aisle while the app is in the background', async () => {
    const { walkAway, notifications } = await julieEnteredInA1();
    appIs('background');

    await walkAway();

    expect(shownTexts(notifications)).toEqual([NOTICE_FR]);
    expect(notifications.shown[0]?.sessionId).toBe('session-1');
  });

  it('opens the correction of #22 when Julie taps it', async () => {
    const { walkAway, tap } = await julieEnteredInA1();
    appIs('background');
    await walkAway();
    await screen.findByText(PARKED_IN_A1, visibleText);

    await tap('session-1');

    expect(await screen.findByRole('header', { name: NOT_MY_SPOT })).toBeOnTheScreen();
    expect(screen.getByLabelText(CORRECTED_SPOT_NUMBER)).toBeOnTheScreen();
  });

  it('brings the session tab forward when the tap finds Julie on another tab', async () => {
    const { walkAway, tap } = await julieEnteredInA1();
    appIs('background');
    await walkAway();
    await userEvent.setup({ advanceTimers: jest.advanceTimersByTimeAsync }).press(screen.getByRole('tab', { name: 'Compte' }));
    expect(screen.getByRole('tab', { name: 'Compte', selected: true })).toBeOnTheScreen();

    await tap('session-1');

    expect(await screen.findByRole('tab', { name: 'Session', selected: true })).toBeOnTheScreen();
    expect(await screen.findByLabelText(CORRECTED_SPOT_NUMBER)).toBeOnTheScreen();
  });

  it('opens the correction once: back on the session after « Annuler » and another tab, the details stay', async () => {
    const { walkAway, tap } = await julieEnteredInA1();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTimeAsync });
    appIs('background');
    await walkAway();
    await tap('session-1');
    await user.press(await screen.findByRole('button', { name: 'Annuler' }));

    await user.press(screen.getByRole('tab', { name: 'Compte' }));
    await user.press(screen.getByRole('tab', { name: 'Session' }));

    expect(await screen.findByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(screen.queryByLabelText(CORRECTED_SPOT_NUMBER)).toBeNull();
  });

  it('opens nothing for a tap on another session’s notification', async () => {
    const { walkAway, tap } = await julieEnteredInA1();
    appIs('background');
    await walkAway();
    await screen.findByText(PARKED_IN_A1, visibleText);

    await tap('session-0');

    expect(screen.getByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(screen.queryByLabelText(CORRECTED_SPOT_NUMBER)).toBeNull();
  });

  it('shows nothing while the app is in the foreground', async () => {
    const { walkAway, notifications } = await julieEnteredInA1();
    appIs('active');

    await walkAway();

    expect(await screen.findByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(notifications.shown).toEqual([]);
  });

  it('shows nothing when the detected aisle is the assigned one', async () => {
    const { walkAway, enterAisle, notifications, parkingSession } = await julieEnteredInA1();
    appIs('background');
    await enterAisle(AISLE_A_MINOR);

    await walkAway();

    expect(parkingSession.parkedReports).toEqual([expect.objectContaining({ aisleMinor: AISLE_A_MINOR })]);
    expect(await screen.findByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(notifications.shown).toEqual([]);
  });

  it('keeps the session presumed in A-1, with « Ce n’est pas ma place », when Julie ignores the notification', async () => {
    const { walkAway, notifications } = await julieEnteredInA1();
    appIs('background');
    await walkAway();

    await advance(TEN_MINUTES);

    expect(notifications.shown).toHaveLength(1);
    expect(screen.getByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: NOT_MY_SPOT })).toBeOnTheScreen();
  });

  it('reads « Parked in A-1 — Somewhere else? Tap to correct. » on a device in English', async () => {
    const { walkAway, notifications } = await julieEnteredInA1('en');
    appIs('background');

    await walkAway();

    expect(shownTexts(notifications)).toEqual([NOTICE_EN]);
  });
});

describe('asking for notifications before the first scan (story #25)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('asks once the « Toujours » explanation is answered, before the scanner is used', async () => {
    const notifications = new FakeSpotNotifications();
    const { user } = await signInAndOpenScanner({ notifications, parkingSession: new FakeParkingSessionClient(null) });
    expect(await screen.findByText(TITLE_FR)).toBeOnTheScreen();
    expect(notifications.permissionRequests).toBe(0);

    await user.press(screen.getByRole('button', { name: 'Continuer' }));

    expect(await screen.findByLabelText('Contenu du QR')).toBeOnTheScreen();
    expect(notifications.permissionRequests).toBe(1);
  });
});
