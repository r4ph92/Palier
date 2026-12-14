import { connectToDatabase } from '../infrastructure/postgres/database.ts';
import { giveSimulatedCards } from './giveSimulatedCards.ts';
import { databaseUrlAllowedForSeeding } from './seedGuard.ts';

const connection = connectToDatabase(databaseUrlAllowedForSeeding(process.env));
try {
  const emails = await giveSimulatedCards(connection.database);
  console.log(emails.length === 0 ? 'Every driver already has a card.' : `Simulated card 4242 given to: ${emails.join(', ')}`);
} finally {
  await connection.close();
}
