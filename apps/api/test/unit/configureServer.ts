import type { EntryGateRepository } from '../../src/domain/entries/EntryGateRepository.ts';
import { systemClock, type Clock } from '../../src/domain/time/Clock.ts';
import type { WebSessionMessaging } from '../../src/domain/webEntries/WebSessionMessaging.ts';
import type { TextMessageSender } from '../../src/domain/messages/TextMessageSender.ts';
import type { FastifyInstance } from 'fastify';
import { composeMessaging, type ComposedMessaging } from '../../src/composeMessaging.ts';
import { spotHoldServicesOf } from '../../src/composeSpotHolds.ts';
import type { MessageDelivery } from '../../src/config/messageDelivery.ts';
import { createTestClock } from '../../src/domain/time/TestClock.ts';
import { buildServer } from '../../src/http/buildServer.ts';
import type { LogStream } from '../../src/http/serverLogger.ts';
import { FakeCardGateway } from './fakeCardGateway.ts';
import type { Driver } from '../../src/domain/drivers/Driver.ts';
import { FakeDriverRepository } from './fakeDriverRepository.ts';
import { FakeVehicleRepository } from './fakeVehicleRepository.ts';
import { FakeOperatorRepository } from './fakes/fakeOperatorRepository.ts';
import { fakeOperatorStripe } from './fakes/fakeOperatorStripe.ts';
import { FakeCurrentParkingSessions } from './fakes/fakeCurrentParkingSessions.ts';
import { FakeExits } from './fakes/fakeExits.ts';
import { FakeParkedAnswers } from './fakes/fakeParkedAnswers.ts';
import { FakeParkedPresumptions } from './fakes/fakeParkedPresumptions.ts';
import { FakeReceipts } from './fakes/fakeReceipts.ts';
import { FakeSpotTakenReports } from './fakes/fakeSpotTakenReports.ts';
import { fakeEntries } from './fakes/entryFakes.ts';
import { fakeWebEntries } from './fakes/webEntryFakes.ts';
import { developmentWalletPasses } from './fakes/walletPassFakes.ts';
import { STRICT_POLICY } from './fakes/entryGateFakes.ts';
import { FakeSpotHoldRepository } from './fakes/fakeSpotHolds.ts';
import { FakeGateDeviceKeyRepository } from './fakes/gateFixtures.ts';
import { fakeGateDependencies, fakeRepositories } from './fakes/serverDependencies.ts';

const noLots = { findOnlineLots: () => Promise.resolve([]) };

interface ServerOptions {
  readonly testSignInEnabled?: boolean;
  readonly demoMode?: boolean;
  readonly minimumAppVersion?: string;
  readonly entryClock?: Clock;
  readonly deviceKeys?: FakeGateDeviceKeyRepository;
  readonly entryGates?: EntryGateRepository;
  readonly drivers?: readonly Driver[];
  // False stands in for a server without Stripe keys or a payments simulation.
  readonly webPayments?: boolean;
  // Turns the server log on and collects its lines.
  readonly logStream?: LogStream;
  // Captured by default, so /demo/messages exists and the session page offers a text.
  readonly messageDelivery?: MessageDelivery;
  // Stands in for the provider instead of the capture, e.g. one that fails.
  readonly textSender?: TextMessageSender;
  // #60: no signer by default; development signs with the in-memory certificate, made once per test file.
  readonly walletPassSigning?: 'none' | 'development' | undefined;
}

export const TEST_WEB_ORIGIN = 'https://palier.app';

// The one place route tests build the real server over fake repositories.
export function configureServer({ testSignInEnabled = false, demoMode = false, minimumAppVersion, entryClock, deviceKeys, entryGates, drivers, webPayments = true, logStream, messageDelivery = 'captured', textSender, walletPassSigning }: ServerOptions = {}) {
  const driverRepository = new FakeDriverRepository(drivers);
  const vehicleRepository = new FakeVehicleRepository();
  const entries = fakeEntries({
    drivers: driverRepository,
    vehicles: vehicleRepository,
    ...(entryClock === undefined ? {} : { clock: entryClock }),
    ...(entryGates === undefined ? {} : { gates: entryGates }),
  });
  const parkingSessions = new FakeCurrentParkingSessions();
  const parkedPresumptions = new FakeParkedPresumptions();
  const parkedAnswers = new FakeParkedAnswers();
  const spotTakenReports = new FakeSpotTakenReports();
  const exits = new FakeExits();
  const receipts = new FakeReceipts();
  const testClock = createTestClock();
  const operatorRepository = new FakeOperatorRepository();
  const spotHolds = new FakeSpotHoldRepository();
  const messaging = messagingOf({ messageDelivery, textSender, entryClock });
  const webEntries = webEntriesOf({ webPayments, entryGates, entryClock, messaging: messaging.webSessions, walletPassSigning });
  const server: FastifyInstance = buildServer({
    gates: { ...fakeGateDependencies(), ...(deviceKeys === undefined ? {} : { deviceKeys }) },
    repositories: { ...fakeRepositories({ lotAvailabilityRepository: noLots, driverRepository, vehicleRepository, operatorRepository, parkingSessions, parkedPresumptions, parkedAnswers, spotTakenReports }), receipts },
    operatorStripe: fakeOperatorStripe(operatorRepository).dependencies,
    cardGateway: new FakeCardGateway(),
    entries: entries.dependencies,
    webEntries: webEntries.dependencies,
    capturedMessages: messaging.capture,
    exits: { exits, payments: entries.payments },
    spotHolds: spotHoldServicesOf({ repository: spotHolds, prerequisites: { vehicles: vehicleRepository, drivers: driverRepository }, sessions: entries.sessions, policy: STRICT_POLICY }),
    testClock,
    settings: { testSignInEnabled, demoMode, minimumAppVersion, ...(logStream === undefined ? {} : { logsRequests: true, logStream }) },
  });
  return { server, driverRepository, vehicleRepository, entries, webEntries, messages: messaging.capture, spotHolds, parkingSessions, parkedPresumptions, parkedAnswers, spotTakenReports, exits, receipts, testClock };
}

interface MessagingOptions {
  readonly messageDelivery: MessageDelivery;
  readonly textSender: TextMessageSender | undefined;
  readonly entryClock: Clock | undefined;
}

function messagingOf({ messageDelivery, textSender, entryClock }: MessagingOptions): ComposedMessaging {
  const messaging = composeMessaging({ delivery: messageDelivery, webOrigin: TEST_WEB_ORIGIN, clock: entryClock ?? systemClock });
  if (textSender === undefined || messaging.webSessions === null) {
    return messaging;
  }
  return { ...messaging, webSessions: { ...messaging.webSessions, texts: textSender } };
}

interface WebEntryOptions {
  readonly webPayments: boolean;
  readonly entryGates: EntryGateRepository | undefined;
  readonly entryClock: Clock | undefined;
  readonly messaging: WebSessionMessaging | null;
  readonly walletPassSigning: ServerOptions['walletPassSigning'];
}

function webEntriesOf({ webPayments, entryGates, entryClock, messaging, walletPassSigning }: WebEntryOptions) {
  return fakeWebEntries({
    hasPayments: webPayments,
    messaging,
    walletPasses: walletPassSigning === 'development' ? developmentWalletPasses(TEST_WEB_ORIGIN) : null,
    ...(entryGates === undefined ? {} : { gates: entryGates }),
    ...(entryClock === undefined ? {} : { clock: entryClock }),
  });
}

// Every route the server registers, as "METHOD /path" with the :params kept, read from Fastify's route tree.
export async function registeredRoutes(server: FastifyInstance): Promise<string[]> {
  await server.ready();
  const segments: string[] = [];
  const routes: string[] = [];
  for (const line of server.printRoutes({ commonPrefix: false }).split('\n')) {
    const column = line.search(/[^│├└─ ]/);
    if (column === -1) {
      continue;
    }
    const depth = column / 4;
    segments.length = depth;
    segments[depth] = line.slice(column, line.indexOf(' ('));
    const methods = line.slice(line.indexOf(' (') + 2, -1).split(', ');
    for (const method of methods.filter((name) => name !== 'HEAD')) {
      routes.push(`${method} ${segments.join('')}`);
    }
  }
  return routes;
}
