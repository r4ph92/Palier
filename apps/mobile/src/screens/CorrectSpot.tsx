import type { CurrentParkingSession, EntrySessionState } from '@palier/shared-types';
import { useEffect, useState } from 'react';
import { TextButton } from '../components/TextButton';
import { useAccessibilityFocusOnMount } from '../components/useAccessibilityFocusOnMount';
import { i18n } from '../i18n/i18n';

// idle: the action as first shown; correcting: the form replaces the details; cancelled: the action again, which takes VoiceOver back.
type CorrectionStep = 'idle' | 'correcting' | 'cancelled';

export interface SpotCorrection {
  readonly isCorrecting: boolean;
  readonly takesFocus: boolean;
  start(): void;
  cancel(): void;
}

// A tap on the presumed spot notification asks for the form; the screen that opens it says so, and the request is gone (decision 056).
export interface CorrectionRequest {
  readonly sessionId: string;
  readonly onOpened: () => void;
}

// Held above the details, which the form unmounts while the driver corrects the spot.
export function useSpotCorrection(session: CurrentParkingSession, request: CorrectionRequest | null = null): SpotCorrection {
  const [step, setStep] = useStepPerSession(session);
  const requested = request !== null && request.sessionId === session.sessionId && canCorrect(session.state) ? request : null;
  if (requested !== null && step !== 'correcting') {
    setStep('correcting');
  }
  useEffect(() => requested?.onOpened(), [requested]);
  return {
    isCorrecting: step === 'correcting',
    takesFocus: step === 'cancelled',
    start: () => setStep('correcting'),
    cancel: () => setStep('cancelled'),
  };
}

// Another session, or the same one moved on, starts idle.
function useStepPerSession({ sessionId, state }: CurrentParkingSession): [CorrectionStep, (step: CorrectionStep) => void] {
  const [step, setStep] = useState<CorrectionStep>('idle');
  const sessionKey = `${sessionId}:${state}`;
  const [stepSessionKey, setStepSessionKey] = useState(sessionKey);
  if (sessionKey !== stepSessionKey) {
    setStepSessionKey(sessionKey);
    setStep('idle');
  }
  return [step, setStep];
}

// Only a presumed spot can be corrected: an answered one is final (decision 021).
export function canCorrect(state: EntrySessionState): boolean {
  return state === 'PARKED_PRESUMED';
}

export function CorrectSpotButton({ correction }: { readonly correction: SpotCorrection }) {
  const focusRef = useAccessibilityFocusOnMount();
  return <TextButton label={i18n.t('session.whereParked.notMySpot')} align="start" focusRef={correction.takesFocus ? focusRef : undefined} onPress={correction.start} />;
}
