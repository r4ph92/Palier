import type { FastifyInstance } from 'fastify';
import type { DriverAccess } from '../../domain/drivers/driverSessions.ts';
import type { Clock } from '../../domain/time/Clock.ts';
import type { ServerDependencies } from '../buildServer.ts';
import { registerCurrentParkingSessionRoute } from './currentParkingSessionRoute.ts';
import { registerParkedAnswerRoute } from './parkedAnswerRoute.ts';
import { registerParkedPresumptionRoute } from './parkedPresumptionRoute.ts';
import { registerReceiptRoutes } from './receiptRoutes.ts';
import { registerSpotTakenRoute } from './spotTakenRoute.ts';

type ParkingSessionRepositories = Pick<ServerDependencies['repositories'], 'currentParkingSessions' | 'parkedPresumptions' | 'parkedAnswers' | 'spotTakenReports' | 'receipts'>;

interface ParkingSessionRouteDependencies {
  readonly repositories: ParkingSessionRepositories;
  readonly clock: Clock;
}

// The session in progress, and what the driver tells about it once walking away from the car.
export function registerParkingSessionRoutes(server: FastifyInstance, driverAccess: DriverAccess, { repositories, clock }: ParkingSessionRouteDependencies): void {
  registerCurrentParkingSessionRoute(server, driverAccess, { sessions: repositories.currentParkingSessions, clock });
  registerParkedPresumptionRoute(server, driverAccess, repositories.parkedPresumptions);
  registerParkedAnswerRoute(server, driverAccess, repositories.parkedAnswers);
  registerSpotTakenRoute(server, driverAccess, repositories.spotTakenReports);
  registerReceiptRoutes(server, driverAccess, repositories.receipts);
}
