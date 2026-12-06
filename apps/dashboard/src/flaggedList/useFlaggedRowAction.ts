import { useState } from 'react';
import { type DisplayedErrorCode } from '../api/DashboardApiError.ts';
import { followUpRefusal, type Refusal, type RefusalFollowUps } from '../api/followUpRefusal.ts';
import { useGuardedRequest } from '../forms/useGuardedRequest.ts';
import { useFocusAfterRender } from '../lotMap/useFocusAfterRender.ts';
import { useSessionRefresh } from '../session/SessionRefreshContext.tsx';

export interface RowRefusalOf<Row> extends Refusal {
  readonly row: Row;
}

export interface FlaggedListConfig<Row, Answer> {
  readonly initial: readonly Row[];
  readonly idOf: (row: Row) => string;
  readonly rowsOf: (answer: Answer) => readonly Row[];
  readonly reload: () => Promise<readonly Row[]>;
  // After these refusals the flagged list on the page is out of date: it is read again before the operator retries.
  readonly outOfDateCodes: readonly DisplayedErrorCode[];
  // Code of the refusal that says the row itself no longer exists.
  readonly notFoundCode: DisplayedErrorCode;
  // The row is gone, so the sentence names what it was about.
  readonly goneRefusal: (row: Row, values: Refusal['values']) => Refusal;
  readonly focusIdOf: (rowId: string) => string;
  readonly emptyFocusId: string;
}

interface RowStatus<Row> {
  // The row being handled shows the busy state and no other row accepts a click meanwhile.
  readonly busy: Row | null;
  readonly refusal: RowRefusalOf<Row> | null;
  // The row handled last, for the status line; any later click forgets it.
  readonly done: Row | null;
}

export interface FlaggedRowAction<Row, Answer> extends RowStatus<Row> {
  readonly rows: readonly Row[];
  // A refusal whose row the reloaded list no longer has: the page says it in the status line instead.
  readonly listRefusal: Refusal | null;
  readonly run: (row: Row, request: () => Promise<Answer>, onSettled?: () => void) => Promise<void>;
  // Turning the page leaves a refused row behind, so its reason goes too.
  readonly forgetRefusal: () => void;
}

type Outcome<Answer> = { readonly answer: Answer } | { readonly refusal: Refusal };

const IDLE = { busy: null, refusal: null, done: null };

async function attempt<Answer>(request: () => Promise<Answer>, followUps: RefusalFollowUps): Promise<Outcome<Answer>> {
  try {
    return { answer: await request() };
  } catch (failure) {
    return { refusal: await followUpRefusal(failure, followUps) };
  }
}

// The list shows only what the API answered: a handled row leaves it, a refused one stays with the reason beside its row.
export function useFlaggedRowAction<Row, Answer>(config: FlaggedListConfig<Row, Answer>): FlaggedRowAction<Row, Answer> {
  const guarded = useGuardedRequest();
  const list = useFlaggedList(config);
  const [status, setStatus] = useState<RowStatus<Row>>(IDLE);
  const followUps = useRefusalFollowUps(config, list.show);
  const run = (row: Row, request: () => Promise<Answer>, onSettled?: () => void) =>
    guarded.run(async () => {
      setStatus({ ...IDLE, busy: row });
      const outcome = await attempt(request, followUps);
      onSettled?.();
      if ('answer' in outcome) {
        list.showAfterAnswer(config.rowsOf(outcome.answer), row);
        setStatus({ ...IDLE, done: row });
        return;
      }
      setStatus({ ...IDLE, refusal: { ...outcome.refusal, row } });
    });
  const forgetRefusal = () => setStatus((current) => ({ ...current, refusal: null }));
  return { ...status, rows: list.rows, listRefusal: listRefusalOf(config, status.refusal, list.rows), run, forgetRefusal };
}

function listRefusalOf<Row, Answer>(config: FlaggedListConfig<Row, Answer>, refusal: RowRefusalOf<Row> | null, rows: readonly Row[]): Refusal | null {
  if (refusal === null || rows.some((row) => config.idOf(row) === config.idOf(refusal.row))) {
    return null;
  }
  if (refusal.code !== config.notFoundCode) {
    return refusal;
  }
  return config.goneRefusal(refusal.row, refusal.values);
}

// Focus stays in the list the API answered: on the row now at the handled one's place, or the last row, or the status line once the list is empty.
function focusIdAfter<Row, Answer>(config: FlaggedListConfig<Row, Answer>, remaining: readonly Row[], handledIndex: number): string {
  const neighbour = remaining[Math.min(handledIndex, remaining.length - 1)];
  return neighbour === undefined ? config.emptyFocusId : config.focusIdOf(config.idOf(neighbour));
}

function useFlaggedList<Row, Answer>(config: FlaggedListConfig<Row, Answer>) {
  const focusAfterRender = useFocusAfterRender();
  const [rows, setRows] = useState(config.initial);
  const showAfterAnswer = (remaining: readonly Row[], handled: Row) => {
    const handledIndex = rows.findIndex((row) => config.idOf(row) === config.idOf(handled));
    focusAfterRender(focusIdAfter(config, remaining, handledIndex));
    setRows(remaining);
  };
  return { rows, show: setRows, showAfterAnswer };
}

function useRefusalFollowUps<Row, Answer>(config: FlaggedListConfig<Row, Answer>, show: (rows: readonly Row[]) => void): RefusalFollowUps {
  const refreshSession = useSessionRefresh();
  const reloadList = async (): Promise<boolean> => {
    try {
      show(await config.reload());
      return true;
    } catch {
      return false;
    }
  };
  const refreshOn = (code: DisplayedErrorCode) => (config.outOfDateCodes.includes(code) ? reloadList() : null);
  return { refreshSession, refreshOn, reloadFailedCode: 'SPOT_RELOAD_FAILED' };
}
