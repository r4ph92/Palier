import { PalierUnreachableError } from './LotsClient';

export const DEFAULT_TIMEOUT_MILLISECONDS = 8000;

export interface TimeoutFetchOptions {
  readonly fetchFunction: typeof fetch;
  readonly timeoutMilliseconds: number;
}

export async function fetchWithinTimeout(url: string, init: RequestInit, options: TimeoutFetchOptions): Promise<Response> {
  const { fetchFunction, timeoutMilliseconds } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMilliseconds);
  try {
    return await fetchFunction(url, { ...init, signal: controller.signal });
  } catch (error) {
    throw new PalierUnreachableError('network error or timeout', { cause: error });
  } finally {
    clearTimeout(timeout);
  }
}
