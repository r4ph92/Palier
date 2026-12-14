import { HttpParkingSessionClient } from '../src/api/HttpParkingSessionClient';
import { julieAtParkingDemo } from './fakeParkingSessionClient';

function clientAnswering(body: unknown) {
  const fetchFunction = jest.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 })));
  return new HttpParkingSessionClient({ baseUrl: 'http://localhost:3000', token: 'julie-token', onUnauthorized: () => undefined, onConsentRequired: () => undefined, fetchFunction });
}

describe('HttpParkingSessionClient entry aisle', () => {
  it('reads the entry aisle, null when the API does not say or sends something else', async () => {
    const olderSession: Record<string, unknown> = { ...julieAtParkingDemo() };
    delete olderSession['entryAisleCode'];

    await expect(clientAnswering({ session: julieAtParkingDemo({ entryAisleCode: 'B' }) }).current()).resolves.toMatchObject({ entryAisleCode: 'B' });
    await expect(clientAnswering({ session: olderSession }).current()).resolves.toMatchObject({ entryAisleCode: null });
    await expect(clientAnswering({ session: { ...julieAtParkingDemo(), entryAisleCode: 7 } }).current()).resolves.toMatchObject({ entryAisleCode: null });
  });
});
