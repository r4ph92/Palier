import type { Translations } from './fr';
import { SENDING, TOO_MANY_ATTEMPTS, UNREACHABLE } from './sharedEn';

export const spotTakenEn: Translations['session']['spotTaken'] = {
  action: 'Spot taken',
  confirmLead: 'Confirm that spot ',
  confirmTrail: ' is taken?',
  confirm: 'Report %{number} taken',
  cancel: 'Keep %{number}',
  sending: SENDING,
  newSpotLead: 'New spot: ',
  noneFree: 'No other free spot for your vehicle\u00A0— if %{number} is free again, park there and enter %{number}; otherwise, ask staff',
  unreachable: UNREACHABLE,
  tooManyAttempts: TOO_MANY_ATTEMPTS,
  limitReached: 'You have reached the report limit for this session. Go to the spot shown or tell staff where you are.',
};
