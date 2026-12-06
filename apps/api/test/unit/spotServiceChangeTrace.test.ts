import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PgDialect } from 'drizzle-orm/pg-core';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { PostgresLotSpotRepository } from '../../src/infrastructure/postgres/PostgresLotSpotRepository.ts';
import { deleteSpotWithoutHistoryStatement, insertServiceChangeStatement } from '../../src/infrastructure/postgres/lotSpotStatements.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer } from './fakes/dashboardServer.ts';
import type { FakeLotSpotRepository, FakeSpot } from './fakes/fakeLotSpotRepository.ts';
import { lotSpotRoutesOf } from './fakes/lotSpotRoutes.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

describe('who took a spot out of service (route)', () => {
  let server: FastifyInstance;
  let spots: FakeLotSpotRepository;

  afterEach(() => server.close());

  async function spotA3() {
    ({ server, lotSpots: spots } = startDashboardServer());
    const spot = spots.spots.find(({ lotId, number }) => lotId === PARKING_DEMO_ID && number === 'A-3') as FakeSpot;
    return { spot, routes: lotSpotRoutesOf(server, PARKING_DEMO_ID), cookies: await dashboardCookieFor(server, sophie) };
  }

  it('records Sophie as the member who took A-3 out, then the member who put it back, keeping both', async () => {
    const { spot, routes, cookies } = await spotA3();

    await routes.setService(cookies, spot.id, true);
    await routes.setService(cookies, spot.id, false);

    expect(spots.serviceChanges).toEqual([
      { spotId: spot.id, changedByUserId: sophie.id, newState: 'OUT_OF_SERVICE' },
      { spotId: spot.id, changedByUserId: sophie.id, newState: 'AVAILABLE' },
    ]);
  });

  it('records nothing when the spot is already in the wanted state', async () => {
    const { spot, routes, cookies } = await spotA3();

    await routes.setService(cookies, spot.id, false);

    expect(spots.serviceChanges).toEqual([]);
  });

  it('records nothing when the spot is in use', async () => {
    const { spot, routes, cookies } = await spotA3();
    spot.state = 'ASSIGNED';

    expect((await routes.setService(cookies, spot.id, true)).statusCode).toBe(409);
    expect(spots.serviceChanges).toEqual([]);
  });

  it('records nothing when another operator tries', async () => {
    const { spot, routes } = await spotA3();

    const refused = await routes.setService(await dashboardCookieFor(server, pierre), spot.id, true);

    expect(refused.statusCode).toBe(404);
    expect(spots.serviceChanges).toEqual([]);
  });
});

describe('who took a spot out of service (Postgres)', () => {
  const OPERATOR = 'operator-sophie';
  const spot = { lotId: 'lot-demo', spotId: 'spot-a3' };
  const dialect = new PgDialect();

  function lockedLot(): ScriptedSql {
    return new ScriptedSql().answer('lock-owned-lot', [{ id: spot.lotId }]);
  }

  it('writes the trace in the transaction of the change, with the member id and the new state', async () => {
    const scripted = lockedLot().answer('take-spot-out-of-service', [{ aisle_id: 'aisle-a' }]);

    await new PostgresLotSpotRepository(scripted.database()).takeSpotOutOfService(OPERATOR, spot, 'user-sophie');

    expect(scripted.transactionsOf('insert-spot-service-change')).toEqual(scripted.transactionsOf('take-spot-out-of-service'));
    expect(scripted.statement('insert-spot-service-change')?.params).toEqual([spot.lotId, spot.spotId, 'user-sophie', 'OUT_OF_SERVICE']);
  });

  it('writes the trace of a put-back with the available state', async () => {
    const scripted = lockedLot().answer('put-spot-back-in-service', [{ aisle_id: 'aisle-a' }]);

    await new PostgresLotSpotRepository(scripted.database()).putSpotBackInService(OPERATOR, spot, 'user-sophie');

    expect(scripted.statement('insert-spot-service-change')?.params).toContain('AVAILABLE');
  });

  it.each([
    ['in use', [{ state: 'ASSIGNED', aisle_id: 'aisle-a' }]],
    ['already out of service', [{ state: 'OUT_OF_SERVICE', aisle_id: 'aisle-a' }]],
    ['not found', []],
  ])('writes no trace when the spot is %s', async (_name, stateRows) => {
    const scripted = lockedLot().answer('read-live-spot-state', stateRows);

    await new PostgresLotSpotRepository(scripted.database()).takeSpotOutOfService(OPERATOR, spot, 'user-sophie');

    expect(scripted.count('insert-spot-service-change')).toBe(0);
  });

  it('keeps nothing but the member id, no name or email', () => {
    const { sql } = dialect.sqlToQuery(insertServiceChangeStatement(spot, 'user-sophie', 'AVAILABLE'));

    expect(sql).toBe('insert into spot_service_change (lot_id, spot_id, changed_by_user_id, new_state) values ($1, $2, $3, $4)');
  });

  it('retires instead of deleting a spot that has a trace, so the trace keeps its spot', () => {
    const { sql } = dialect.sqlToQuery(deleteSpotWithoutHistoryStatement(OPERATOR, spot));

    expect(sql).toContain('from spot_service_change past where past.spot_id = spot.id');
  });
});
