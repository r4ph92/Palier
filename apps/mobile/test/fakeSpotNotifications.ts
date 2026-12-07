import type { PresumedSpotNotice, SpotNotifications } from '../src/notifications/SpotNotifications';

export class FakeSpotNotifications implements SpotNotifications {
  permissionRequests = 0;
  readonly shown: PresumedSpotNotice[] = [];
  #listeners = new Set<(sessionId: string) => void>();

  askBeforeFirstScan(): Promise<void> {
    this.permissionRequests += 1;
    return Promise.resolve();
  }

  showPresumedSpot(notice: PresumedSpotNotice): Promise<void> {
    this.shown.push(notice);
    return Promise.resolve();
  }

  onPresumedSpotOpened(listener: (sessionId: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  tap(sessionId: string): void {
    this.#listeners.forEach((listener) => listener(sessionId));
  }
}
