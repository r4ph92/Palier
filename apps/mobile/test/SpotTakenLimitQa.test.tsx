import { screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { PalierUnreachableError } from '../src/api/LotsClient';
import { PalierRejectedError } from '../src/api/VehicleClient';
import { CONFIRM_A1_TAKEN, julieReportingA1, julieThroughTheGate, KEEP_A1, REPORT_A1, SPOT_TAKEN } from './spotTakenRig';
import { asSeen, visibleText } from './visibleText';
import { CONFIRM_TYPED, WHERE_PARKED } from './whereParkedRig';

const LIMIT_FR = 'Vous avez atteint la limite de signalements pour cette session. Rendez-vous à la place indiquée ou signalez votre position au personnel.';
const LIMIT_EN = 'You have reached the report limit for this session. Go to the spot shown or tell staff where you are.';
const UNREACHABLE_FR = 'Impossible de joindre Palier. Vérifiez votre connexion, puis réessayez.';
const A1_CONFIRMED_FR = 'A-1 · Palier P1 · Allée A. Entrée confirmée';

function limitAnnouncements(message: string): unknown[][] {
  return jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.filter(([announced]) => asSeen(announced) === message);
}

describe('the spot-taken report limit in the app (story #129, QA)', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 5) }));
  afterEach(() => jest.useRealTimers());

  it('shows the French refusal, keeps A-1 and reads nothing again when Palier refuses past the cap', async () => {
    const { user, parkingSession } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    const readsBefore = parkingSession.requests;

    await user.press(screen.getByRole('button', { name: REPORT_A1 }));

    expect(await screen.findByRole('alert')).toHaveTextContent(LIMIT_FR);
    expect(parkingSession.spotTakenReports).toEqual(['A-1']);
    expect(parkingSession.requests).toBe(readsBefore);
    expect(screen.getByLabelText(A1_CONFIRMED_FR, visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(/Nouvelle place/, visibleText)).toBeNull();
    expect(screen.queryByText(LIMIT_EN, visibleText)).toBeNull();
    expect(screen.queryByText(/report limit|Spot taken|Keep A/i, visibleText)).toBeNull();
  });

  it('shows the English refusal on an English device and keeps A-1 without a French word', async () => {
    const { user, parkingSession } = await julieThroughTheGate('en');
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    const readsBefore = parkingSession.requests;

    await user.press(screen.getByRole('button', { name: 'Spot taken' }));
    await user.press(screen.getByRole('button', { name: /^Report A-⁠?1 taken$/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(LIMIT_EN);
    expect(parkingSession.requests).toBe(readsBefore);
    expect(screen.queryByText(/limite de signalements|Place prise|Garder/, visibleText)).toBeNull();
    expect(screen.queryByText(/New spot/, visibleText)).toBeNull();
  });

  it('announces the refusal again when Julie confirms a second time past the cap', async () => {
    const { user, parkingSession } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear();

    await user.press(screen.getByRole('button', { name: REPORT_A1 }));
    await screen.findByRole('alert');
    await user.press(screen.getByRole('button', { name: REPORT_A1 }));
    await screen.findByRole('alert');

    expect(parkingSession.spotTakenReports).toEqual(['A-1', 'A-1']);
    expect(limitAnnouncements(LIMIT_FR)).toHaveLength(2);
  });

  it('drops the refusal once Julie keeps A-1, and shows no stale refusal when she opens « Place prise » again', async () => {
    const { user, parkingSession } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    await user.press(screen.getByRole('button', { name: REPORT_A1 }));
    await screen.findByRole('alert');

    await user.press(screen.getByRole('button', { name: KEEP_A1 }));
    expect(screen.queryByRole('alert')).toBeNull();
    await user.press(screen.getByRole('button', { name: SPOT_TAKEN }));

    expect(screen.getByText(CONFIRM_A1_TAKEN, visibleText)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('replaces the refusal with « Impossible de joindre Palier » when the next try gets no answer', async () => {
    const { user, parkingSession } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    await user.press(screen.getByRole('button', { name: REPORT_A1 }));
    await screen.findByRole('alert');

    parkingSession.spotTakenFailure = new PalierUnreachableError('offline');
    await user.press(screen.getByRole('button', { name: REPORT_A1 }));

    expect(await screen.findByText(UNREACHABLE_FR, visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(LIMIT_FR, visibleText)).toBeNull();
  });

  it('still lets Julie answer « Où êtes-vous garé ? » after the refusal once she walks away elsewhere', async () => {
    const { user, parkingSession, enterAisle, walkAway } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierRejectedError('SPOT_REPORT_LIMIT');
    await user.press(screen.getByRole('button', { name: REPORT_A1 }));
    await screen.findByRole('alert');

    await enterAisle(2);
    await walkAway();
    expect(await screen.findByRole('header', { name: WHERE_PARKED })).toBeOnTheScreen();
    expect(screen.queryByText(LIMIT_FR, visibleText)).toBeNull();
    await user.type(screen.getByLabelText('Numéro de place'), 'B-2');
    await user.press(screen.getByRole('button', { name: CONFIRM_TYPED }));

    expect(await screen.findByText('Garé en B-2', visibleText)).toBeOnTheScreen();
    expect(parkingSession.spotAnswers).toEqual(['B-2']);
  });
});
