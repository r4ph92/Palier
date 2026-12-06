import { PalierUnauthorizedError } from '../api/AuthClient';
import { PalierStatusError, PalierUnreachableError } from '../api/LotsClient';
import { PalierConsentRequiredError, PalierRejectedError } from '../api/VehicleClient';

const TOO_MANY_REQUESTS = 429;

// refresh: the session moved on without this report (parked, reassigned elsewhere, closed), so the screen reads it again.
// limit: the session made all the reports it may; the driver keeps the spot and is told so.
// tooMany: the driver sent too many reports lately; the spot is kept and they try again in a few minutes.
// silent: a refused token or a missing notice already moved the app off the tabs.
// unreachable: no answer, or a busy lot; the driver can try again.
export type SpotTakenFailure = 'refresh' | 'limit' | 'tooMany' | 'silent' | 'unreachable';

export function spotTakenFailureOf(error: unknown): SpotTakenFailure {
  if (error instanceof PalierRejectedError) {
    return error.code === 'SPOT_REPORT_LIMIT' ? 'limit' : 'refresh';
  }
  if (error instanceof PalierUnauthorizedError || error instanceof PalierConsentRequiredError) {
    return 'silent';
  }
  if (error instanceof PalierStatusError && error.status === TOO_MANY_REQUESTS) {
    return 'tooMany';
  }
  if (!(error instanceof PalierUnreachableError)) {
    console.error('Reporting the assigned spot taken failed', error);
  }
  return 'unreachable';
}
