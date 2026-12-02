import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { PRIVACY_NOTICE_VERSION } from '@palier/shared-types/privacy';

const API = process.env.PALIER_LANE_API ?? '';
const DB_CONTAINER = process.env.PALIER_LANE_DB_CONTAINER ?? 'palier-postgres-1';
const DB = process.env.PALIER_LANE_DB ?? 'palier_l129';
const DEMO_LOT_ID = '00000000-0000-4000-8000-000000000201';
const ENTREE_DEMO = { id: '00000000-0000-4000-8000-000000000701', key: 'gkXGrHor9PJGFGYu4xrNZ5nMkid18rTHXBmuCuI63as', qrSecret: 'yyjpDWRCZm_vTBSRn1E5B9ExTvklzWnyhygcOQIFPiE' };
const SORTIE_DEMO = { id: '00000000-0000-4000-8000-000000000702', key: 'Vlsp0SpmrjrASkf5BViukfAHhaqATVEuKnksWh1tcOw' };

interface Answer {
  readonly status: number;
  readonly body: Record<string, unknown> & { readonly token?: string; readonly sessionId?: string; readonly error?: string };
}

interface Request {
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly token: string | null;
  readonly body?: unknown;
}

function sql(query: string): string {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'palier', '-d', DB, '-tA', '-c', query]).toString().trim();
}

async function send({ method, path, token, body }: Request): Promise<Answer> {
  const headers: Record<string, string> = {};
  if (token !== null) headers.authorization = `Bearer ${token}`;
  const init: RequestInit = body === undefined ? { method, headers } : { method, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const response = await fetch(`${API}${path}`, init);
  const text = await response.text();
  return { status: response.status, body: text === '' ? {} : (JSON.parse(text) as Answer['body']) };
}

const get = (path: string, token: string | null) => send({ method: 'GET', path, token });
const post = (path: string, token: string | null, body?: unknown) => send({ method: 'POST', path, token, body });

async function signIn(firstName: string): Promise<string> {
  const drivers = (await get('/v1/test/drivers', null)).body as unknown as { id: string; firstName: string }[];
  const driver = drivers.find((candidate) => candidate.firstName === firstName);
  const token = (await post('/v1/test/sign-in', null, { driverId: driver?.id })).body.token ?? '';
  await post('/v1/consent', token, { noticeVersion: PRIVACY_NOTICE_VERSION });
  await post('/v1/me/vehicles', token, { plate: `QA ${firstName.slice(0, 3).toUpperCase()}`, province: 'QC' });
  return token;
}

interface SessionView {
  readonly sessionId: string;
  readonly spot: { readonly number: string };
}

const currentSession = async (token: string) => (await get('/v1/me/session', token)).body.session as SessionView | null;
const passage = (gate: { id: string; key: string }) => post(`/v1/gates/${gate.id}/passage`, gate.key, { closedAt: new Date().toISOString() });

async function leave(token: string): Promise<void> {
  const session = await currentSession(token);
  if (session === null) return;
  await post(`/v1/entries/${session.sessionId}/exit`, token);
  await passage(SORTIE_DEMO);
}

async function enter(token: string): Promise<string> {
  await leave(token);
  const qrContent = gateQrLink(ENTREE_DEMO.id, ENTREE_DEMO.qrSecret);
  const offer = await post('/v1/entries', token, { qrContent });
  const entry = offer.status === 409 ? await post('/v1/entries', token, { qrContent, tariff: offer.body.tariff }) : offer;
  expect(entry.status, JSON.stringify(entry.body)).toBe(201);
  await passage(ENTREE_DEMO);
  return entry.body.sessionId ?? '';
}

async function reportAssigned(token: string, sessionId: string): Promise<Answer & { readonly spot: string }> {
  const spot = (await currentSession(token))?.spot.number ?? '';
  return { ...(await post(`/v1/entries/${sessionId}/spot-taken`, token, { spotNumber: spot })), spot };
}

describe.skipIf(API === '')('the spot-taken cap on the lane API (story #129, QA)', () => {
  beforeAll(() => {
    sql(`update app_user set stripe_customer_id = 'cus_sim_qa', default_pm_id = 'pm_sim_qa', card_brand = 'visa', card_last4 = '4242' where first_name in ('Nadia', 'Marc')`);
  });

  it('accepts no fourth report in one session, even after the car that took a reported spot left and the spot came back to her', async () => {
    const reporter = await signIn('Nadia');
    const taker = await signIn('Marc');
    const sessionId = await enter(reporter);
    const first = await reportAssigned(reporter, sessionId);
    expect(first.status).toBe(200);
    const takerSession = await enter(taker);
    await post(`/v1/entries/${takerSession}/parked`, taker, { detectedAt: new Date().toISOString() });
    expect((await post(`/v1/entries/${takerSession}/spot`, taker, { spotNumber: first.spot })).status).toBe(200);
    await leave(taker);

    const accepted = [first.spot];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const next = await reportAssigned(reporter, sessionId);
      if (next.status !== 200) {
        expect(next.body.error).toBe('SPOT_REPORT_LIMIT');
        break;
      }
      accepted.push(next.spot);
    }

    expect(accepted, `accepted reports ${accepted.join(', ')} in lot ${DEMO_LOT_ID}`).toHaveLength(3);
    await leave(reporter);
  });
});
