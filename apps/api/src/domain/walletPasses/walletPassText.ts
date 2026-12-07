import type { SessionLinkLanguage } from '../webEntries/sessionLinkText.ts';
import type { WalletPassLabels } from './WalletPass.ts';

export const WALLET_PASS_LABELS: Readonly<Record<SessionLinkLanguage, WalletPassLabels>> = {
  fr: { spot: 'Place', entered: 'Entrée', openSession: 'Ouvrir ma session', linkOnBack: 'Lien au dos du passe' },
  en: { spot: 'Spot', entered: 'Entered', openSession: 'Open my session', linkOnBack: 'Link on the back of the pass' },
};

export const WALLET_PASS_DESCRIPTIONS: Readonly<Record<SessionLinkLanguage, (lotName: string, spot: string) => string>> = {
  fr: (lotName, spot) => `${lotName} — place ${spot}`,
  en: (lotName, spot) => `${lotName} — spot ${spot}`,
};
