import { palierFetch } from './appUpdate';
import { PalierUnauthorizedError } from './AuthClient';
import { DEFAULT_TIMEOUT_MILLISECONDS, fetchWithinTimeout } from './fetchWithinTimeout';
import { PalierStatusError } from './LotsClient';

const UNAUTHORIZED = 401;

export interface AuthEndpointRequesterOptions {
  readonly baseUrl: string;
  readonly fetchFunction?: typeof fetch;
  readonly timeoutMilliseconds?: number;
}

export class AuthEndpointRequester {
  readonly #baseUrl: string;
  readonly #fetchFunction: typeof fetch;
  readonly #timeoutMilliseconds: number;

  constructor(options: AuthEndpointRequesterOptions) {
    this.#baseUrl = options.baseUrl;
    this.#fetchFunction = options.fetchFunction ?? palierFetch;
    this.#timeoutMilliseconds = options.timeoutMilliseconds ?? DEFAULT_TIMEOUT_MILLISECONDS;
  }

  async request(path: string, init: RequestInit): Promise<Response> {
    const response = await fetchWithinTimeout(`${this.#baseUrl}${path}`, init, { fetchFunction: this.#fetchFunction, timeoutMilliseconds: this.#timeoutMilliseconds });
    if (response.status === UNAUTHORIZED) {
      throw new PalierUnauthorizedError();
    }
    if (!response.ok) {
      throw new PalierStatusError(response.status);
    }
    return response;
  }
}
