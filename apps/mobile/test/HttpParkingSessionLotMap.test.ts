import { HttpParkingSessionClient } from '../src/api/HttpParkingSessionClient';
import { julieAtParkingDemo } from './fakeParkingSessionClient';
import { U_LOT } from './lotMapFixture';

function clientAnswering(body: unknown) {
  const fetchFunction = jest.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 })));
  return new HttpParkingSessionClient({ baseUrl: 'http://localhost:3000', token: 'julie-token', onUnauthorized: () => undefined, onConsentRequired: () => undefined, fetchFunction });
}

describe('HttpParkingSessionClient lot map', () => {
  it('reads the map of an outdoor lot, null from an older API or a map it cannot draw', async () => {
    const olderSession: Record<string, unknown> = { ...julieAtParkingDemo() };
    delete olderSession['lotMap'];

    await expect(clientAnswering({ session: julieAtParkingDemo({ lotMap: U_LOT }) }).current()).resolves.toMatchObject({ lotMap: U_LOT });
    await expect(clientAnswering({ session: olderSession }).current()).resolves.toMatchObject({ lotMap: null });
    await expect(clientAnswering({ session: { ...julieAtParkingDemo(), lotMap: { spots: 'all' } } }).current()).resolves.toMatchObject({ lotMap: null });
  });
});
