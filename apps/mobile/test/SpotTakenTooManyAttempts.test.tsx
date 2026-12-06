import { screen } from '@testing-library/react-native';
import { PalierStatusError } from '../src/api/LotsClient';
import { julieReportingA1, julieThroughTheGate, REPORT_A1 } from './spotTakenRig';
import { visibleText } from './visibleText';

const TOO_MANY_FR = 'Trop de tentatives, réessayez dans quelques minutes';
const TOO_MANY_EN = 'Too many attempts, try again in a few minutes';
const A1_CONFIRMED_FR = 'A-1 · Palier P1 · Allée A. Entrée confirmée';

describe('the spot-taken burst limit in the app (story #226)', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 5) }));
  afterEach(() => jest.useRealTimers());

  it('tells Julie to try again in a few minutes and keeps A-1 when Palier answers 429', async () => {
    const { user, parkingSession } = await julieReportingA1();
    parkingSession.spotTakenFailure = new PalierStatusError(429);
    const readsBefore = parkingSession.requests;

    await user.press(screen.getByRole('button', { name: REPORT_A1 }));

    expect(await screen.findByRole('alert')).toHaveTextContent(TOO_MANY_FR);
    expect(parkingSession.requests).toBe(readsBefore);
    expect(screen.getByLabelText(A1_CONFIRMED_FR, visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(/Nouvelle place/, visibleText)).toBeNull();
  });

  it('says it in English on an English device, without a French word', async () => {
    const { user, parkingSession } = await julieThroughTheGate('en');
    parkingSession.spotTakenFailure = new PalierStatusError(429);

    await user.press(screen.getByRole('button', { name: 'Spot taken' }));
    await user.press(screen.getByRole('button', { name: /^Report A-⁠?1 taken$/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(TOO_MANY_EN);
    expect(screen.queryByText(/Trop de tentatives|Place prise/, visibleText)).toBeNull();
  });
});
