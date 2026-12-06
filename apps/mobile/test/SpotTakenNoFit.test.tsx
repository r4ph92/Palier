import { screen } from '@testing-library/react-native';
import { PalierRejectedError } from '../src/api/VehicleClient';
import { julieThroughTheGate, NONE_FREE, NONE_FREE_EN, REPORT_A1, SPOT_TAKEN } from './spotTakenRig';
import { visibleText } from './visibleText';
import { CONFIRM_TYPED, REFUSAL_MESSAGES, WHERE_PARKED } from './whereParkedRig';

type Driver = Awaited<ReturnType<typeof julieThroughTheGate>>['user'];

// No other spot fits: Palier asks where Julie parked, A-1 still her own and reported taken.
async function julieWithNothingFitting(language: 'fr' | 'en' = 'fr') {
  const rig = await julieThroughTheGate(language);
  rig.parkingSession.replacementSpot = null;
  return rig;
}

async function reportA1(user: Driver) {
  await user.press(screen.getByRole('button', { name: SPOT_TAKEN }));
  await user.press(screen.getByRole('button', { name: REPORT_A1 }));
  await screen.findByRole('header', { name: WHERE_PARKED });
}

async function answer(user: Driver, spotNumber: string) {
  await user.type(screen.getByLabelText('Numéro de place'), spotNumber);
  await user.press(screen.getByRole('button', { name: CONFIRM_TYPED }));
}

describe('« Place prise » when no other spot fits the vehicle (story #220)', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 5) }));
  afterEach(() => jest.useRealTimers());

  it('names A-1 as the answer left, and staff otherwise', async () => {
    const { user } = await julieWithNothingFitting();

    await reportA1(user);

    expect(screen.getByText(NONE_FREE, visibleText)).toBeOnTheScreen();
  });

  it('places Julie in A-1 when she follows the notice', async () => {
    const { user, parkingSession } = await julieWithNothingFitting();
    await reportA1(user);

    await answer(user, 'A-1');

    expect(await screen.findByText('Garé en A-1', visibleText)).toBeOnTheScreen();
    expect(parkingSession.spotAnswers).toEqual(['A-1']);
  });

  it('still refuses the reserved A-5, and keeps the question and its notice', async () => {
    const { user, parkingSession } = await julieWithNothingFitting();
    await reportA1(user);
    parkingSession.answerFailure = new PalierRejectedError('SPOT_NOT_SUITABLE');

    await answer(user, 'A-5');

    expect(await screen.findByText(REFUSAL_MESSAGES.SPOT_NOT_SUITABLE, visibleText)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: WHERE_PARKED })).toBeOnTheScreen();
    expect(screen.getByText(NONE_FREE, visibleText)).toBeOnTheScreen();
  });

  it('reads the notice in English on an English device', async () => {
    const { user } = await julieWithNothingFitting('en');

    await user.press(screen.getByRole('button', { name: 'Spot taken' }));
    await user.press(screen.getByRole('button', { name: /^Report A-⁠?1 taken$/ }));

    expect(await screen.findByText(NONE_FREE_EN, visibleText)).toBeOnTheScreen();
  });
});
