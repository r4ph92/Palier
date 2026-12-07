import { screen, userEvent } from '@testing-library/react-native';
import type { SupportedLanguage } from '../src/i18n/i18n';
import { julieAtParkingDemo } from './fakeParkingSessionClient';
import { julieWith } from './walkAwayRig';

export const SPOT_TAKEN = 'Place prise';
export const CONFIRM_A1_TAKEN = 'Confirmer que la place A-1 est prise ?';
// The labels carry the spot number, with the word joiner that keeps « A-1 » whole.
export const REPORT_A1 = /^Signaler A-\u2060?1 prise$/;
export const KEEP_A1 = /^Garder A-\u2060?1$/;
export const NONE_FREE = 'Aucune autre place libre pour votre véhicule — si A-1 s’est libérée, garez-vous-y et indiquez A-1 ; sinon, adressez-vous au personnel';
export const NONE_FREE_EN = 'No other free spot for your vehicle — if A-1 is free again, park there and enter A-1; otherwise, ask staff';

// Julie went through the gate on A-1 and has not parked yet.
export async function julieThroughTheGate(language: SupportedLanguage = 'fr') {
  const rig = await julieWith(julieAtParkingDemo(), language);
  return { ...rig, user: userEvent.setup({ advanceTimers: jest.advanceTimersByTimeAsync }) };
}

// Julie tapped « Place prise »: the question waits for « Confirmer ».
export async function julieReportingA1() {
  const rig = await julieThroughTheGate();
  await rig.user.press(screen.getByRole('button', { name: SPOT_TAKEN }));
  return rig;
}
