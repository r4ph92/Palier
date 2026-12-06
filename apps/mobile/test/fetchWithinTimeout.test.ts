import { fetchWithinTimeout } from '../src/api/fetchWithinTimeout';
import { PalierUnreachableError } from '../src/api/LotsClient';

const URL = 'http://localhost:3000/v1/me';

describe('fetchWithinTimeout', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('returns a response that arrives before the timeout and clears the timer', async () => {
    const response = new Response('{}');
    const fetchFunction = jest.fn(() => Promise.resolve(response));

    await expect(fetchWithinTimeout(URL, { method: 'GET' }, { fetchFunction, timeoutMilliseconds: 8000 })).resolves.toBe(response);

    expect(jest.getTimerCount()).toBe(0);
  });

  it('aborts the request and reports it unreachable when no response arrives in time', async () => {
    let signal: AbortSignal | null | undefined;
    const fetchFunction = jest.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    });

    const pending = fetchWithinTimeout(URL, { method: 'GET' }, { fetchFunction, timeoutMilliseconds: 8000 });
    const outcome = expect(pending).rejects.toBeInstanceOf(PalierUnreachableError);
    jest.advanceTimersByTime(8000);

    await outcome;
    expect(signal?.aborted).toBe(true);
  });

  it('reports a network error as unreachable and keeps its cause', async () => {
    const networkError = new TypeError('Network request failed');
    const fetchFunction = jest.fn(() => Promise.reject(networkError));

    await expect(fetchWithinTimeout(URL, { method: 'GET' }, { fetchFunction, timeoutMilliseconds: 8000 })).rejects.toMatchObject({
      constructor: PalierUnreachableError,
      cause: networkError,
    });
    expect(jest.getTimerCount()).toBe(0);
  });
});
