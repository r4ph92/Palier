/** @typedef {import('@palier/shared-types').AssignedSpot} AssignedSpot */
/** @typedef {import('@palier/shared-types').WebEntryQuoteResponse} WebEntryQuoteResponse */
/** @typedef {import('@palier/shared-types').WebEntryRefusalCode | import('@palier/shared-types').WebExitRefusalCode} WebEntryRefusalCode */
/** @typedef {'fr' | 'en'} Language */

/**
 * French first; English when the browser asks for it. Every key exists in both.
 * @satisfies {Record<Language, Record<string, string>>}
 */
export const translations = {
  fr: {
    pageTitle: 'Entrer sans l’app — Palier',
    eyebrow: 'Palier · entrée sans l’app',
    loading: 'Chargement…',
    paymentHeading: 'Paiement',
    noticeLine: 'En payant, vous acceptez que Stripe conserve votre moyen de paiement pour que Palier facture le temps réel à la sortie, même au-delà de 24 h. Palier garde les renseignements de votre visite 90 jours.',
    noticeSummary: 'Vos renseignements',
    noticeIntro: 'Si vous entrez sans l’app, Palier conserve :',
    noticeTimes: 'les heures d’entrée et de sortie',
    noticeSpot: 'la place attribuée',
    noticePayment: 'la référence de paiement',
    noticeCookie: 'un témoin de 30 jours sur ce navigateur, pour retrouver votre session',
    noticeNoAccount: 'Palier ne conserve ni plaque ni compte.',
    noticeEmail: 'Votre adresse courriel, si votre portefeuille ou le formulaire la fournit, sert au lien de votre session et à votre reçu ; elle reste chez Stripe, Palier ne la conserve pas.',
    noticePurpose: 'Ces renseignements servent à trouver votre place, à facturer le stationnement et à assurer la sécurité des lieux.',
    noticeRetention: 'Les renseignements identifiants sont conservés 90 jours après votre visite, puis anonymisés.',
    payWithCard: 'Autoriser et entrer',
    cardEmailLabel: 'Courriel (facultatif)',
    cardEmailNote: 'Pour recevoir le lien de votre session et votre reçu.',
    paySimulated: 'Payer (simulation de test)',
    barrierOpen: 'Barrière ouverte',
    seeSession: 'Voir ma session',
    freeSpotsOne: '{count} place libre',
    freeSpotsOther: '{count} places libres',
    full: 'Complet',
    hold: '{hold} seront autorisés sur votre carte ; vous ne paierez que le temps réel ({increment} par {minutes} min)',
    paying: 'Autorisation en cours…',
    entering: 'Paiement autorisé, attribution de votre place…',
    spot: 'Votre place : {number} · Palier {level} · Allée {aisle}',
    fullReleased: 'Complet — aucun montant retenu',
    fullHeld: 'Complet — l’autorisation n’a pas pu être annulée ; votre banque la libérera d’elle-même',
    unreachable: 'Connexion impossible. Vérifiez le réseau, puis réessayez.',
    QR_NOT_RECOGNIZED: 'QR non reconnu',
    NOT_AN_ENTRY_GATE: 'Ce QR n’est pas celui d’une entrée',
    LOT_NOT_IN_SERVICE: 'Ce parking n’est pas en service',
    OPERATOR_NOT_PAYABLE: 'Ce parking n’est pas en service',
    GATE_UNAVAILABLE: 'Cette borne est hors service',
    GATE_SILENT: 'Cette borne est hors service',
    LOT_FULL: 'Complet',
    PAYMENT_NOT_AUTHORIZED: 'Paiement non autorisé : aucune entrée n’a été ouverte',
    PAYMENTS_UNAVAILABLE: 'Le paiement est indisponible pour le moment. Réessayez dans un instant.',
    TOO_MANY_ENTRIES: 'Trop de tentatives. Réessayez dans quelques minutes.',
    leaving: 'Ouverture de la barrière…',
    NOT_AN_EXIT_GATE: 'Ce QR n’est pas celui d’une sortie',
    SESSION_NOT_FOUND: 'Nous ne retrouvons pas votre session. Utilisez le lien reçu par courriel ou texto ou votre passe Wallet, ou appelez le personnel (interphone).',
    QR_NOT_THIS_LOT: 'Ce QR n’appartient pas au parking de votre session',
    ENTRY_NOT_CONFIRMED: 'Votre entrée n’est pas encore confirmée. Appelez le personnel (interphone).',
    SESSION_CLOSED: 'Cette session est déjà fermée. Appelez le personnel (interphone).',
    LOT_BUSY: 'Le parking est occupé. Rescannez le QR dans un instant.',
    TOO_MANY_EXITS: 'Trop de tentatives. Réessayez dans quelques minutes.',
  },
  en: {
    pageTitle: 'Enter without the app — Palier',
    eyebrow: 'Palier · entry without the app',
    loading: 'Loading…',
    paymentHeading: 'Payment',
    noticeLine: 'By paying, you agree that Stripe keeps your payment method so Palier can bill the actual time at the exit, even beyond 24 hours. Palier keeps your visit details for 90 days.',
    noticeSummary: 'Your information',
    noticeIntro: 'If you enter without the app, Palier keeps:',
    noticeTimes: 'your entry and exit times',
    noticeSpot: 'the spot assigned to you',
    noticePayment: 'a payment reference',
    noticeCookie: 'a 30-day cookie on this browser, so you can find your session again',
    noticeNoAccount: 'Palier keeps no licence plate and no account.',
    noticeEmail: 'Your email address, if your wallet or the form provides it, is used for your session link and your receipt; it stays with Stripe, and Palier does not keep it.',
    noticePurpose: 'We use this to find your spot, bill your parking and keep the lot secure.',
    noticeRetention: 'Identifying information is kept 90 days after your visit, then anonymized.',
    payWithCard: 'Authorize and enter',
    cardEmailLabel: 'Email (optional)',
    cardEmailNote: 'To receive your session link and your receipt.',
    paySimulated: 'Pay (test simulation)',
    barrierOpen: 'Gate open',
    seeSession: 'See my session',
    freeSpotsOne: '{count} free spot',
    freeSpotsOther: '{count} free spots',
    full: 'Full',
    hold: '{hold} will be authorized on your card; you only pay for the time you actually park ({increment} per {minutes} min)',
    paying: 'Authorizing…',
    entering: 'Payment authorized, assigning your spot…',
    spot: 'Your spot: {number} · Level {level} · Aisle {aisle}',
    fullReleased: 'Full — nothing was held on your card',
    fullHeld: 'Full — the authorization could not be cancelled; your bank will release it on its own',
    unreachable: 'Cannot connect. Check the network, then try again.',
    QR_NOT_RECOGNIZED: 'QR code not recognized',
    NOT_AN_ENTRY_GATE: 'This QR code is not an entry terminal',
    LOT_NOT_IN_SERVICE: 'This parking is not in service',
    OPERATOR_NOT_PAYABLE: 'This parking is not in service',
    GATE_UNAVAILABLE: 'This terminal is out of order',
    GATE_SILENT: 'This terminal is out of order',
    LOT_FULL: 'Full',
    PAYMENT_NOT_AUTHORIZED: 'Payment not authorized: no entry was opened',
    PAYMENTS_UNAVAILABLE: 'Payment is unavailable right now. Try again in a moment.',
    TOO_MANY_ENTRIES: 'Too many attempts. Try again in a few minutes.',
    leaving: 'Opening the gate…',
    NOT_AN_EXIT_GATE: 'This QR code is not an exit terminal',
    SESSION_NOT_FOUND: 'We cannot find your session. Use the link you received by email or text or your Wallet pass, or call staff (intercom).',
    QR_NOT_THIS_LOT: 'This QR code does not belong to the parking of your session',
    ENTRY_NOT_CONFIRMED: 'Your entry is not confirmed yet. Call staff (intercom).',
    SESSION_CLOSED: 'This session is already closed. Call staff (intercom).',
    LOT_BUSY: 'The parking is busy. Scan the QR code again in a moment.',
    TOO_MANY_EXITS: 'Too many attempts. Try again in a few minutes.',
  },
};

/** @typedef {keyof typeof translations.fr} TextKey */

export const LOCALES = { fr: 'fr-CA', en: 'en-CA' };

/**
 * The browser's first language decides; anything but English reads French, the product's first language.
 * @param {readonly string[]} browserLanguages
 * @returns {Language}
 */
export function pickLanguage(browserLanguages) {
  const [first = ''] = browserLanguages;
  return first.toLowerCase().startsWith('en') ? 'en' : 'fr';
}

/**
 * @param {Language} language
 * @param {TextKey} key
 * @param {Readonly<Record<string, string | number>>} [values]
 * @returns {string}
 */
export function translate(language, key, values = {}) {
  return fillTemplate(translations[language][key], values);
}

/**
 * @param {string} template
 * @param {Readonly<Record<string, string | number>>} values
 * @returns {string}
 */
export function fillTemplate(template, values) {
  return template.replace(/\{(\w+)\}/g, (placeholder, name) => String(values[name] ?? placeholder));
}

/**
 * @param {number} cents
 * @param {Language} language
 * @returns {string}
 */
export function formatMoney(cents, language) {
  return new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency: 'CAD' }).format(cents / 100);
}

/**
 * @param {Language} language
 * @param {number} count
 * @returns {string}
 */
export function freeSpotsText(language, count) {
  if (count === 0) {
    return translate(language, 'full');
  }
  return translate(language, count === 1 ? 'freeSpotsOne' : 'freeSpotsOther', { count });
}

/**
 * @param {Language} language
 * @param {WebEntryQuoteResponse} quote
 * @returns {string}
 */
export function holdText(language, { holdCents, tariff }) {
  return translate(language, 'hold', {
    hold: formatMoney(holdCents, language),
    increment: formatMoney(tariff.incrementCents, language),
    minutes: tariff.incrementMinutes,
  });
}

/**
 * @param {Language} language
 * @param {AssignedSpot} spot
 * @returns {string}
 */
export function spotText(language, spot) {
  return translate(language, 'spot', { number: spot.number, level: spot.levelCode, aisle: spot.aisleCode });
}

/**
 * A full lot after the payment says whether the authorization was cancelled; any code the page does not know reads as unavailable.
 * @param {Language} language
 * @param {{ readonly error?: unknown, readonly holdReleased?: unknown }} refusal
 * @returns {string}
 */
export function refusalText(language, { error, holdReleased }) {
  if (error === 'LOT_FULL' && typeof holdReleased === 'boolean') {
    return translate(language, holdReleased ? 'fullReleased' : 'fullHeld');
  }
  return translate(language, isRefusalCode(error) ? error : 'PAYMENTS_UNAVAILABLE');
}

/**
 * @param {unknown} code
 * @returns {code is WebEntryRefusalCode}
 */
function isRefusalCode(code) {
  return typeof code === 'string' && /^[A-Z_]+$/.test(code) && code in translations.fr;
}
