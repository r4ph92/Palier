/** @typedef {import('./entryText.js').Language} Language */
import { fillTemplate, LOCALES } from './entryText.js';

/**
 * French first; English when the browser asks for it. Every key exists in both.
 * @satisfies {Record<Language, Record<string, string>>}
 */
export const sessionTranslations = {
  fr: {
    pageTitle: 'Ma session — Palier',
    eyebrow: 'Palier · ma session',
    loading: 'Chargement…',
    enteredAt: 'Entrée',
    elapsed: 'Durée',
    amountSoFar: 'Montant à ce jour',
    receiptHeading: 'Reçu',
    exitedAt: 'Sortie',
    totalPaid: 'Total payé',
    card: 'Carte',
    notFound: 'Session introuvable',
    notFoundHint: 'Seul le navigateur qui a servi à entrer retrouve sa session, pendant 30 jours.',
    ended: 'Session terminée',
    endedHint: '{lot} · aucun reçu à afficher pour l’instant.',
    dailyCap: 'Jamais plus de {cap} par jour.',
    cardNumber: '•••• {last4}',
    unpaid: 'Reste dû : {amount}',
    hours: '{hours} h {minutes} min',
    minutes: '{minutes} min',
    unreachable: 'Connexion impossible. Vérifiez le réseau, puis réessayez.',
    receiptPending: 'Barrière ouverte — votre reçu suivra',
    appOffer: 'Avec l’app : places libres avant de partir, place garantie 15 min, sortie sans geste',
    installApp: 'Installer l’app Palier',
  },
  en: {
    pageTitle: 'My session — Palier',
    eyebrow: 'Palier · my session',
    loading: 'Loading…',
    enteredAt: 'Entered',
    elapsed: 'Time parked',
    amountSoFar: 'Amount so far',
    receiptHeading: 'Receipt',
    exitedAt: 'Exited',
    totalPaid: 'Total paid',
    card: 'Card',
    notFound: 'Session not found',
    notFoundHint: 'Only the browser you entered with finds its session, for 30 days.',
    ended: 'Session ended',
    endedHint: '{lot} · no receipt to show yet.',
    dailyCap: 'Never more than {cap} per day.',
    cardNumber: '•••• {last4}',
    unpaid: 'Still owed: {amount}',
    hours: '{hours} h {minutes} min',
    minutes: '{minutes} min',
    unreachable: 'Cannot connect. Check the network, then try again.',
    receiptPending: 'Barrier open — your receipt will follow',
    appOffer: 'With the app: free spots before you set out, a spot held for 15 min, a hands-free exit',
    installApp: 'Install the Palier app',
  },
};

/** @typedef {keyof typeof sessionTranslations.fr} SessionTextKey */

const MINUTES_PER_HOUR = 60;

/**
 * @param {Language} language
 * @param {SessionTextKey} key
 * @param {Readonly<Record<string, string | number>>} [values]
 * @returns {string}
 */
export function translateSession(language, key, values = {}) {
  return fillTemplate(sessionTranslations[language][key], values);
}

/**
 * @param {Language} language
 * @param {number} totalMinutes
 * @returns {string}
 */
export function durationText(language, totalMinutes) {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  return hours === 0 ? translateSession(language, 'minutes', { minutes }) : translateSession(language, 'hours', { hours, minutes });
}

/**
 * In the browser's time zone: the visitor reads the clock they parked by.
 * @param {Language} language
 * @param {string} instant
 * @returns {string}
 */
export function dateTimeText(language, instant) {
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(instant));
}
