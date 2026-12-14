import { isNull } from 'drizzle-orm';
import type { Database } from '../infrastructure/postgres/database.ts';
import { appUser } from '../infrastructure/postgres/schema.ts';

// The field test signs in with Apple or Google on real phones, where no Stripe key can save a card:
// every driver without one gets the 4242 card PAYMENTS_SIMULATION=success accepts.
export const SIMULATED_CARD = { stripeCustomerId: 'cus_sim_field', defaultPmId: 'pm_sim_field', cardBrand: 'visa', cardLast4: '4242' } as const;

export async function giveSimulatedCards(database: Database): Promise<string[]> {
  const updated = await database.update(appUser).set(SIMULATED_CARD).where(isNull(appUser.defaultPmId)).returning({ email: appUser.email });
  return updated.map(({ email }) => email);
}
