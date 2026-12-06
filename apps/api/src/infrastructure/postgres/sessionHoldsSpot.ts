import { sql, type SQL } from 'drizzle-orm';
import { activeSessionOf } from './activeSessionStates.ts';

type SpotAlias = 'spot' | 's';

// An active session has the spot as its assigned or its confirmed one, whatever state the spot row shows.
// With exceptSessionId, that session is not counted: a session may confirm the spot it holds itself.
export function sessionHoldsSpot(spotAlias: SpotAlias, exceptSessionId?: string): SQL {
  const spotId = sql.raw(`${spotAlias}.id`);
  const otherThanAsker = exceptSessionId === undefined ? sql`` : sql` and holder.id <> ${exceptSessionId}`;
  return sql`exists (select 1 from parking_session holder where (holder.assigned_spot_id = ${spotId} or holder.confirmed_spot_id = ${spotId})${otherThanAsker} and ${activeSessionOf('holder')})`;
}

// An active session reported the spot taken: until that session leaves, the spot goes to nobody else and stays in the lot.
export function sessionReportedSpot(spotAlias: SpotAlias): SQL {
  const spotId = sql.raw(`${spotAlias}.id`);
  const lotId = sql.raw(`${spotAlias}.lot_id`);
  return sql`exists (select 1 from parking_session_reported_spot reported join parking_session reporter on reporter.id = reported.session_id where reported.spot_id = ${spotId} and reported.lot_id = ${lotId} and ${activeSessionOf('reporter')})`;
}

// Also a spot an active session reported taken: that session's exit frees it (spotsFreedOnExit), so its check waits for that exit.
export function sessionHoldsOrReportedSpot(spotAlias: SpotAlias = 'spot'): SQL {
  return sql`(${sessionHoldsSpot(spotAlias)} or ${sessionReportedSpot(spotAlias)})`;
}
