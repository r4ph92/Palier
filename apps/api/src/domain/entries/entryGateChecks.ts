import { checkLotTerms, type LotTermsRefusal } from '../lots/lotTerms.ts';
import type { EntryPolicy } from '../payments/EntryPolicy.ts';
import { gateHealthOf } from '../equipment/gateHealth.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';
import type { EntryGate, EntryGateRepository } from './EntryGateRepository.ts';
import { EntryRefusedError } from './EntryRefusedError.ts';
import { isSignedWith, readGateToken } from './gateToken.ts';

export interface EntryGateSources {
  readonly gates: EntryGateRepository;
  readonly policy: EntryPolicy;
}

export interface EntryGateScan {
  readonly qrContent: string;
  readonly now: Date;
}

export interface CheckedEntryGate {
  readonly gate: EntryGate;
  readonly pricing: PricingPolicy;
}

// The checks the app and the web page share, read only and in this order (decision 007): token, gate kind, lot terms, integration, heartbeat.
export async function checkEntryGate(sources: EntryGateSources, { qrContent, now }: EntryGateScan): Promise<CheckedEntryGate> {
  const gate = await recognizedGate(sources.gates, qrContent);
  const pricing = admittingLotPricing(gate, sources.policy);
  requireListeningGate(gate, now);
  return { gate, pricing };
}

// A malformed token, an unknown gate and a wrong signature get the same refusal, so a QR reveals nothing. The web exit reads it too (#57).
export async function recognizedGate(gates: EntryGateRepository, qrContent: string): Promise<EntryGate> {
  const token = readGateToken(qrContent);
  const gate = token === null ? null : await gates.findGate(token.gateId);
  if (token === null || gate === null || !isSignedWith(token, gate.qrSecret)) {
    throw new EntryRefusedError('QR_NOT_RECOGNIZED');
  }
  return gate;
}

function admittingLotPricing(gate: EntryGate, policy: EntryPolicy): PricingPolicy {
  if (gate.kind !== 'ENTRY') {
    throw new EntryRefusedError('NOT_AN_ENTRY_GATE');
  }
  const terms = checkLotTerms(gate.lot, policy);
  if (!terms.accepted) {
    throw entryRefusalOf(terms.refusal);
  }
  if (gate.integrationKind !== 'SIMULATED') {
    throw new EntryRefusedError('GATE_UNAVAILABLE');
  }
  return terms.pricing;
}

// A gate that stopped beating may not open its barrier, so nothing is reserved or authorized for it (Q47).
// A gate never heard is admitted: gates set up before heartbeats existed keep working until their controller first beats.
function requireListeningGate(gate: EntryGate, now: Date): void {
  if (gateHealthOf(gate.lastHeartbeatAt, now) === 'SILENT') {
    throw new EntryRefusedError('GATE_SILENT');
  }
}

// A lot without a usable price cannot bill a session, so it is out of service until its operator fixes the policy.
function entryRefusalOf(refusal: LotTermsRefusal): EntryRefusedError {
  switch (refusal.kind) {
    case 'offline':
      return new EntryRefusedError('LOT_NOT_IN_SERVICE');
    case 'operatorNotPayable':
      return new EntryRefusedError('OPERATOR_NOT_PAYABLE');
    case 'pricingInvalid':
      return new EntryRefusedError('LOT_NOT_IN_SERVICE', { cause: refusal.cause });
  }
}
