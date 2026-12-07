import type { AisleMinorRepository } from '../../domain/dashboard/AisleMinorRepository.ts';
import type { AisleRemovalRepository } from '../../domain/dashboard/AisleRemovalRepository.ts';
import type { LevelRemovalRepository } from '../../domain/dashboard/LevelRemovalRepository.ts';
import type { CardHoldCanceller } from '../../domain/dashboard/CardHoldCanceller.ts';
import type { ExitIdentificationReader } from '../../domain/dashboard/ExitIdentificationReader.ts';
import type { GateSecretRepository } from '../../domain/dashboard/GateSecretRepository.ts';
import type { LevelOccupancyReader } from '../../domain/dashboard/LevelOccupancyReader.ts';
import type { LotEquipmentReader } from '../../domain/dashboard/LotEquipmentReader.ts';
import type { LotGateRepository } from '../../domain/dashboard/LotGateRepository.ts';
import type { LotMapRepository } from '../../domain/dashboard/LotMapRepository.ts';
import type { SessionTimelineRepository } from '../../domain/dashboard/SessionTimelineRepository.ts';
import type { StaleSessionReviewRepository } from '../../domain/dashboard/StaleSessionReviewRepository.ts';
import type { SpotCheckRepository } from '../../domain/dashboard/SpotCheckRepository.ts';
import type { LotSpotRepository } from '../../domain/dashboard/LotSpotRepository.ts';
import type { LotSetupRepository } from '../../domain/dashboard/LotSetupRepository.ts';
import type { OperatorRepository } from '../../domain/dashboard/OperatorRepository.ts';
import type { OperatorStripeAccounts, OperatorStripeGateway } from '../../domain/dashboard/OperatorStripe.ts';
import type { LotPublicationRepository } from '../../domain/publication/LotPublicationRepository.ts';
import type { SessionAccess } from '../../domain/sessions/sessionTokens.ts';
import type { Clock } from '../../domain/time/Clock.ts';

export interface DashboardStripeDependencies {
  readonly accounts: OperatorStripeAccounts;
  readonly gateway: OperatorStripeGateway;
}

export interface DashboardRouteDependencies {
  // Null without a Stripe key: an operator is still found, then told Stripe is unavailable.
  readonly stripe: DashboardStripeDependencies | null;
  readonly access: SessionAccess;
  readonly operators: OperatorRepository;
  readonly lots: LotSetupRepository;
  readonly occupancy: LevelOccupancyReader;
  readonly maps: LotMapRepository;
  readonly aisleMinors: AisleMinorRepository;
  readonly aisleRemovals: AisleRemovalRepository;
  readonly levelRemovals: LevelRemovalRepository;
  readonly equipment: LotEquipmentReader;
  // The test clock when it is active, so moving it makes a gate silent or a battery reading old.
  readonly clock: Clock;
  readonly spots: LotSpotRepository;
  readonly spotChecks: SpotCheckRepository;
  readonly sessionTimelines: SessionTimelineRepository;
  readonly staleSessionReviews: StaleSessionReviewRepository;
  // Cancels the card hold of a session closed at its last proof; null without a Stripe key, the release job then waits for one.
  readonly holds: CardHoldCanceller | null;
  readonly exitIdentifications: ExitIdentificationReader;
  readonly gates: LotGateRepository;
  readonly gateSecrets: GateSecretRepository;
  readonly publication: LotPublicationRepository;
  readonly testSignInEnabled: boolean;
  readonly secureCookies: boolean;
}
