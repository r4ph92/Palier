import type { SignInResponse, TestDriverListResponse } from '@palier/shared-types';
import { readJson } from '../api/authorizedRequest';
import { AuthEndpointRequester, type AuthEndpointRequesterOptions } from '../api/AuthEndpointRequester';
import { parseSignInResponse } from '../api/parseDriverResponses';
import { parseTestDrivers } from './parseTestSignInResponses';
import type { TestSignInClient } from './TestSignInClient';

export class HttpTestSignInClient implements TestSignInClient {
  readonly #requester: AuthEndpointRequester;

  constructor(options: AuthEndpointRequesterOptions) {
    this.#requester = new AuthEndpointRequester(options);
  }

  async listTestDrivers(): Promise<TestDriverListResponse> {
    const response = await this.#requester.request('/v1/test/drivers', { method: 'GET' });
    return parseTestDrivers(await readJson(response));
  }

  async signInAsTestDriver(driverId: string): Promise<SignInResponse> {
    const response = await this.#requester.request('/v1/test/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ driverId }),
    });
    return parseSignInResponse(await readJson(response));
  }
}
