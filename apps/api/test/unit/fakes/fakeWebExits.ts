import type { ExitClosings } from '../../../src/domain/exits/exitParking.ts';
import type { ClosedExit, ClosedPendingExit, ExitClosing, PendingExitClosing } from '../../../src/domain/exits/ExitRepository.ts';
import type { FakeWebSessionRepository } from './webEntryFakes.ts';

// The exit's closing over the fake web sessions: each closing is the open command the console shows for the exit gate.
export class FakeWebExitClosings implements ExitClosings {
  readonly closings: ExitClosing[] = [];
  readonly pendingClosings: PendingExitClosing[] = [];
  readonly #sessions: FakeWebSessionRepository;

  constructor(sessions: FakeWebSessionRepository) {
    this.#sessions = sessions;
  }

  get openedGateIds(): readonly string[] {
    return [...this.closings, ...this.pendingClosings].map(({ exitGateId }) => exitGateId);
  }

  close(closing: ExitClosing): Promise<ClosedExit> {
    this.closings.push(closing);
    this.#sessions.closePaid(closing.sessionId, closing.exit);
    return Promise.resolve({ outcome: 'closed', exit: closing.exit });
  }

  closeWithPendingCapture(closing: PendingExitClosing): Promise<ClosedPendingExit> {
    this.pendingClosings.push(closing);
    this.#sessions.moveTo(closing.sessionId, 'CLOSED_CAPTURE_PENDING');
    return Promise.resolve({ outcome: 'closed' });
  }
}
