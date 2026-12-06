import { SENDING, TOO_MANY_ATTEMPTS, UNREACHABLE } from './sharedFr';

export const spotTakenFr = {
  action: 'Place prise',
  confirmLead: 'Confirmer que la place ',
  confirmTrail: ' est prise\u00A0?',
  confirm: 'Signaler %{number} prise',
  cancel: 'Garder %{number}',
  sending: SENDING,
  newSpotLead: 'Nouvelle place\u00A0: ',
  noneFree: 'Aucune autre place libre pour votre véhicule\u00A0— si %{number} s’est libérée, garez-vous-y et indiquez %{number}\u00A0; sinon, adressez-vous au personnel',
  unreachable: UNREACHABLE,
  tooManyAttempts: TOO_MANY_ATTEMPTS,
  limitReached: 'Vous avez atteint la limite de signalements pour cette session. Rendez-vous à la place indiquée ou signalez votre position au personnel.',
};
