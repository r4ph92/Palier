// A local notification only: nothing goes through APNs and no device token leaves the iPhone (decision 056).
export interface PresumedSpotNotice {
  readonly sessionId: string;
  readonly text: string;
}

export interface SpotNotifications {
  askBeforeFirstScan(): Promise<void>;
  showPresumedSpot(notice: PresumedSpotNotice): Promise<void>;
  // Calls back with the session of a tapped notice, including the one that opened the app.
  onPresumedSpotOpened(listener: (sessionId: string) => void): () => void;
}
