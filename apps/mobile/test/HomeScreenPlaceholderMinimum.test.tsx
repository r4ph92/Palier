import { act, screen } from '@testing-library/react-native';
import type { LotListResponse } from '@palier/shared-types';
import { AccessibilityInfo } from 'react-native';
import { PalierUnreachableError, type LotsClient } from '../src/api/LotsClient';
import { PLACEHOLDER_DELAY_MILLISECONDS, PLACEHOLDER_MINIMUM_MILLISECONDS } from '../src/components/usePlaceholderVisibility';
import { parkingDemoWith } from './fakeLotsClient';
import { getFreeSpotCount } from './freeSpotCountQueries';
import { renderHomeScreen } from './renderHomeScreen';

const UNREACHABLE_FR = 'Impossible de joindre Palier.';
const PLACEHOLDERS_GONE_AT = PLACEHOLDER_DELAY_MILLISECONDS + PLACEHOLDER_MINIMUM_MILLISECONDS;
let startedAt = 0;

// The one read answers on the fake clock, after the given delay.
class SlowLotsClient implements LotsClient {
  readonly #afterMilliseconds: number;
  readonly #answer: LotListResponse | 'unreachable';

  constructor(afterMilliseconds: number, answer: LotListResponse | 'unreachable') {
    this.#afterMilliseconds = afterMilliseconds;
    this.#answer = answer;
  }

  listLots(): Promise<LotListResponse> {
    const answer = this.#answer;
    return new Promise((resolve, reject) => {
      setTimeout(() => (answer === 'unreachable' ? reject(new PalierUnreachableError('fake')) : resolve(answer)), this.#afterMilliseconds);
    });
  }
}

// Steps the fake clock to a time counted from the screen's first render.
async function advanceTo(milliseconds: number): Promise<void> {
  await act(() => jest.advanceTimersByTimeAsync(startedAt + milliseconds - Date.now()));
}

function placeholderCount(): number {
  return screen.queryAllByTestId('lot-placeholder').length;
}

describe('HomeScreen placeholders, once on screen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    startedAt = Date.now();
  });
  afterEach(() => jest.useRealTimers());

  it('stay on screen for the minimum time when the answer comes 1 ms after they appear', async () => {
    await renderHomeScreen(new SlowLotsClient(PLACEHOLDER_DELAY_MILLISECONDS + 1, parkingDemoWith(10)));

    await advanceTo(PLACEHOLDER_DELAY_MILLISECONDS);
    await advanceTo(PLACEHOLDER_DELAY_MILLISECONDS + 1);
    expect(placeholderCount()).toBe(3);
    await advanceTo(PLACEHOLDERS_GONE_AT - 1);
    expect(placeholderCount()).toBe(3);
    await advanceTo(PLACEHOLDERS_GONE_AT);

    expect(placeholderCount()).toBe(0);
    expect(getFreeSpotCount('10 places libres')).toBeOnTheScreen();
  });

  it('give way to the list as soon as it arrives after the minimum time, with no added wait', async () => {
    await renderHomeScreen(new SlowLotsClient(3000, parkingDemoWith(10)));

    await advanceTo(PLACEHOLDER_DELAY_MILLISECONDS);
    expect(placeholderCount()).toBe(3);
    await advanceTo(2999);
    expect(placeholderCount()).toBe(3);
    await advanceTo(3000);

    expect(placeholderCount()).toBe(0);
    expect(getFreeSpotCount('10 places libres')).toBeOnTheScreen();
  });

  it('give way to the error, announced once, no later than the minimum time after they appear', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    try {
      await renderHomeScreen(new SlowLotsClient(PLACEHOLDER_DELAY_MILLISECONDS + 1, 'unreachable'));
      await advanceTo(PLACEHOLDER_DELAY_MILLISECONDS);
      expect(placeholderCount()).toBe(3);

      await advanceTo(PLACEHOLDERS_GONE_AT);
      expect(placeholderCount()).toBe(0);
      expect(screen.getByText(UNREACHABLE_FR)).toBeOnTheScreen();
      await advanceTo(PLACEHOLDERS_GONE_AT + 1000);

      expect(announce.mock.calls.filter(([message]) => message === UNREACHABLE_FR)).toHaveLength(1);
    } finally {
      announce.mockRestore();
    }
  });
});
