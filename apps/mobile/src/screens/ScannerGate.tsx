import { useEffect, type ReactNode } from 'react';
import { assertNever } from '../assertNever';
import type { BackgroundLocationClient } from '../deviceLocation/BackgroundLocationClient';
import type { LocationExplanationStore } from '../deviceLocation/LocationExplanationStore';
import { useLocationExplanation } from '../deviceLocation/useLocationExplanation';
import type { SpotNotifications } from '../notifications/SpotNotifications';
import { LocationExplanationScreen } from './LocationExplanationScreen';
import { ScanFrame } from './ScanScreen';

interface ScannerGateProps {
  readonly store: LocationExplanationStore;
  readonly location: BackgroundLocationClient;
  readonly notifications: SpotNotifications;
  readonly children: ReactNode;
}

// The first time on a device, the « Always » explanation comes before the scanner, whatever the driver then answers to iOS.
// iOS then asks for notifications, before the first scan: the presumed spot may be told on the lock screen (decision 056).
export function ScannerGate({ store, location, notifications, children }: ScannerGateProps) {
  const { state, continueToPrompt, continueWithout } = useLocationExplanation(store, location);
  const isAnswered = state.status === 'answered';
  useEffect(() => {
    if (isAnswered) {
      notifications.askBeforeFirstScan().catch((error: unknown) => console.error('Asking for notifications failed', error));
    }
  }, [isAnswered, notifications]);
  switch (state.status) {
    case 'reading':
      return <ScanFrame>{null}</ScanFrame>;
    case 'answered':
      return children;
    case 'unanswered':
    case 'prompting':
      return <LocationExplanationScreen isPrompting={state.status === 'prompting'} onContinue={continueToPrompt} onContinueWithout={continueWithout} />;
    default:
      return assertNever(state);
  }
}
