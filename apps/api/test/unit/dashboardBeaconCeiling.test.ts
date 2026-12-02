import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PostgresLotSetupRepository } from '../../src/infrastructure/postgres/PostgresLotSetupRepository.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { LotSetupRepository } from '../../src/domain/dashboard/LotSetupRepository.ts';
import { FakeLotSetupRepository, FakeLotStore } from './fakes/fakeLotSetupRepository.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const garageRoyNord = { name: 'Garage Roy Nord', address: '8000, boulevard Saint-Laurent, Montréal', latitude: 45.54, longitude: -73.62, capacity: 40 };
const SEQUENCE_GENERATOR_LIMIT_EXCEEDED = { code: '2200H', message: 'nextval: reached maximum value of sequence' };
const REFUSALS_IN_A_ROW = 12;

// The time, pid and host change from run to run; a lot's capacity of 40 must not be found inside a timestamp.
const LOG_METADATA = new Set(['time', 'pid', 'hostname']);

function withoutLogMetadata(line: string): string {
  const fields = Object.entries(JSON.parse(line) as Record<string, unknown>);
  return JSON.stringify(Object.fromEntries(fields.filter(([name]) => !LOG_METADATA.has(name))));
}
const SERVICE_UNAVAILABLE = 503;

describe('lot creation at the beacon major ceiling', () => {
  let server: FastifyInstance;
  let scripted: ScriptedSql;
  let lines: string[];

  afterEach(() => server.close());

  function startAtCeiling() {
    lines = [];
    scripted = new ScriptedSql().fail('insert-lot', SEQUENCE_GENERATOR_LIMIT_EXCEEDED);
    const logStream = { write: (line: string) => lines.push(line) };
    ({ server } = startDashboardServer({ testSignInEnabled: true, logsRequests: true, logStream }, { lotSetupRepository: new PostgresLotSetupRepository(scripted.database()) }));
  }

  // The same server keeps its limiter while the test lifts the ceiling, as the story's hand-edited database does.
  function startAtLiftableCeiling(): { lifted: boolean } {
    const ceiling = { lifted: false };
    const open = new FakeLotSetupRepository(new FakeLotStore());
    const spent = new PostgresLotSetupRepository(new ScriptedSql().fail('insert-lot', SEQUENCE_GENERATOR_LIMIT_EXCEEDED).database());
    const lotSetupRepository: LotSetupRepository = {
      createLot: (operatorId, draft) => (ceiling.lifted ? open : spent).createLot(operatorId, draft),
      updateLotPricing: (...parameters) => open.updateLotPricing(...parameters),
      findLotDetailsOfOperator: (...parameters) => open.findLotDetailsOfOperator(...parameters),
      listPricingChangesOfOperator: (...parameters) => open.listPricingChangesOfOperator(...parameters),
    };
    ({ server } = startDashboardServer(undefined, { lotSetupRepository }));
    return ceiling;
  }

  function createLot(cookies: Record<string, string>) {
    return server.inject({ method: 'POST', url: '/v1/dashboard/lots', cookies, headers: writeHeader, payload: garageRoyNord });
  }

  it('answers Pierre and Sophie 503 with a named code instead of 500', async () => {
    startAtCeiling();

    const forPierre = await createLot(await dashboardCookieFor(server, pierre));
    const forSophie = await createLot(await dashboardCookieFor(server, sophie));

    for (const refused of [forPierre, forSophie]) {
      expect(refused.statusCode).toBe(SERVICE_UNAVAILABLE);
      expect(refused.json()).toMatchObject({ error: 'BEACON_MAJORS_EXHAUSTED' });
    }
  });

  it('does not spend the hourly allowance, so Pierre creates a lot once the ceiling is lifted', async () => {
    const ceiling = startAtLiftableCeiling();
    const cookies = await dashboardCookieFor(server, pierre);
    for (let refusals = 0; refusals < REFUSALS_IN_A_ROW; refusals += 1) {
      expect((await createLot(cookies)).statusCode).toBe(SERVICE_UNAVAILABLE);
    }
    ceiling.lifted = true;

    expect((await createLot(cookies)).statusCode).toBe(201);
  });

  it('logs one line naming the refusal, with no SQL, parameter or lot detail', async () => {
    startAtCeiling();

    await createLot(await dashboardCookieFor(server, pierre));

    const refusalLines = lines.filter((line) => line.includes('BEACON_MAJORS_EXHAUSTED'));
    expect(refusalLines).toHaveLength(1);
    const logged = refusalLines.map(withoutLogMetadata).join('');
    for (const secret of ['insert into', 'Garage Roy Nord', 'Saint-Laurent', '45.54', '-73.62', ...(scripted.statement('insert-lot')?.params.map(String) ?? [])]) {
      expect(logged).not.toContain(secret);
    }
    expect(lines.some((line) => line.includes('request failed'))).toBe(false);
  });
});
