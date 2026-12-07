import fastifyCookie from '@fastify/cookie';
import type { WebEntryQrRequest, WebEntryQuoteResponse, WebEntryRequest, WebPaymentRequest, WebPaymentResponse } from '@palier/shared-types';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { EntryGateSources } from '../../domain/entries/entryGateChecks.ts';
import type { ExitSettlement } from '../../domain/exits/exitParking.ts';
import type { Clock } from '../../domain/time/Clock.ts';
import { findWebSession, isOpenWebSession } from '../../domain/webEntries/findWebSession.ts';
import { checkWebEntry, requireFreeSpot, type WebEligibleEntry } from '../../domain/webEntries/checkWebEntry.ts';
import type { WalletPayments } from '../../domain/webEntries/WalletPayments.ts';
import type { WebAdmittedEntry, WebEntryAdmission } from '../../domain/webEntries/WebEntryAdmission.ts';
import type { WebSessionFinder } from '../../domain/webEntries/WebSessionFinder.ts';
import type { WebSessionMessaging } from '../../domain/webEntries/WebSessionMessaging.ts';
import { deliverQuietly, type VisitorEmails } from '../../domain/webEntries/VisitorEmails.ts';
import type { WebWalletPasses } from '../../domain/walletPasses/WebWalletPasses.ts';
import { WebEntryRefusedError } from '../../domain/webEntries/WebEntryRefusedError.ts';
import { WEB_ENTRY_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS, WEB_PAYMENT_LIMIT, WEB_QUOTE_LIMIT } from '../../domain/webEntries/webEntryLimits.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import {
  webEntryQrRequestSchema,
  webEntryQuoteResponseSchema,
  webEntryRequestSchema,
  webEntryResponseSchema,
  webPaymentRequestSchema,
  webPaymentResponseSchema,
} from '../schemas/webEntrySchemas.ts';
import { AfterResponse } from './afterResponse.ts';
import { handleWebEntryError } from './handleWebEntryError.ts';
import { readWebSessionToken, setWebSessionCookie } from './webSessionCookie.ts';

const CREATED = 201;

// Null without Stripe keys or a payments simulation: the page still says which lot it is, then every payment answers PAYMENTS_UNAVAILABLE.
export interface WebPayments {
  readonly wallet: WalletPayments;
  readonly admission: WebEntryAdmission;
}

export interface WebEntryRouteDependencies {
  readonly gates: EntryGateSources;
  // #57: the app's exit closings and card authorizer, for the visitor who leaves by the exit QR.
  readonly exits: ExitSettlement;
  readonly payments: WebPayments | null;
  readonly sessions: WebSessionFinder;
  readonly clock: Clock;
  readonly secureCookies: boolean;
  // #59: null with MESSAGE_DELIVERY=none, and the session page then offers no text.
  readonly messaging: WebSessionMessaging | null;
  // #60: null without WALLET_PASS_SIGNING or a certificate, and the session page then offers no pass.
  readonly walletPasses: WebWalletPasses | null;
  // #58: null with MESSAGE_DELIVERY=none or without payments; otherwise the link at entry and the receipt at exit, by email.
  readonly visitorEmails: VisitorEmails | null;
}

interface QrRoute {
  readonly Body: WebEntryQrRequest;
}

interface PaymentRoute {
  readonly Body: WebPaymentRequest;
}

interface EnterRoute {
  readonly Body: WebEntryRequest;
}

interface WebEntryLimiters {
  readonly quote: SlidingWindowLimiter;
  readonly payment: SlidingWindowLimiter;
  readonly entry: SlidingWindowLimiter;
}

// No driver token and no consent: the visitor has no account (decision 054). The address is the only key the limits can count by.
export function registerWebEntryRoutes(server: FastifyInstance, dependencies: WebEntryRouteDependencies): void {
  const limiters = createWebEntryLimiters();
  const entryEmails = new AfterResponse();
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.setErrorHandler(handleWebEntryError);
    scope.post<QrRoute>('/v1/web/entries/quote', { schema: { body: webEntryQrRequestSchema, response: { 200: webEntryQuoteResponseSchema } } }, (request) =>
      quote(request, dependencies, limiters.quote),
    );
    scope.post<PaymentRoute>('/v1/web/entries/payment', { schema: { body: webPaymentRequestSchema, response: { 200: webPaymentResponseSchema } } }, (request) =>
      prepare(request, dependencies, limiters.payment),
    );
    scope.post<EnterRoute>(
      '/v1/web/entries',
      { schema: { body: webEntryRequestSchema, response: { [CREATED]: webEntryResponseSchema } }, onResponse: entryEmails.run },
      (request, reply) => enter({ request, reply, entryEmails }, dependencies, limiters.entry),
    );
  });
}

function createWebEntryLimiters(): WebEntryLimiters {
  return {
    quote: createSlidingWindowLimiter(WEB_QUOTE_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS),
    payment: createSlidingWindowLimiter(WEB_PAYMENT_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS),
    entry: createSlidingWindowLimiter(WEB_ENTRY_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS),
  };
}

// Read only: a full lot answers with no free spot, so the page can name the lot and say « Complet ».
async function quote(request: FastifyRequest<QrRoute>, dependencies: WebEntryRouteDependencies, limiter: SlidingWindowLimiter): Promise<WebEntryQuoteResponse> {
  requireAllowed(limiter, request.ip);
  const entry = await checkedEntry(request.body.qrContent, dependencies);
  const { wallet } = paymentsOf(dependencies);
  const openSessionHere = await hasOpenSessionIn(entry.gate.lotId, request, dependencies);
  return { lotName: entry.gate.lotName, freeSpotCount: entry.freeSpotCount, tariff: tariffOf(entry), holdCents: entry.hold.amountCents, checkout: wallet.checkout, openSessionHere };
}

// #56: scanning the entry QR again while parked here shows the session page, not a second payment.
async function hasOpenSessionIn(lotId: string, request: FastifyRequest, { sessions, clock }: WebEntryRouteDependencies): Promise<boolean> {
  const record = await findWebSession(sessions, { token: readWebSessionToken(request), now: clock() });
  return record !== null && record.lotId === lotId && isOpenWebSession(record);
}

// Only a payment that passed every check counts against the limit: a wrong QR or a full lot never reaches Stripe.
async function prepare(request: FastifyRequest<PaymentRoute>, dependencies: WebEntryRouteDependencies, limiter: SlidingWindowLimiter): Promise<WebPaymentResponse> {
  const entry = await checkedEntry(request.body.qrContent, dependencies);
  requireFreeSpot(entry);
  const { wallet } = paymentsOf(dependencies);
  requireAllowed(limiter, request.ip);
  return wallet.prepare(entry.hold, request.body.language ?? 'fr');
}

interface EnterExchange {
  readonly request: FastifyRequest<EnterRoute>;
  readonly reply: FastifyReply;
  readonly entryEmails: AfterResponse;
}

async function enter(exchange: EnterExchange, dependencies: WebEntryRouteDependencies, limiter: SlidingWindowLimiter): Promise<FastifyReply> {
  const { request, reply } = exchange;
  const entry = await checkedEntry(request.body.qrContent, dependencies);
  const { admission } = paymentsOf(dependencies);
  requireAllowed(limiter, request.ip);
  const admitted = await admission.admit({ entry, paymentIntentId: request.body.paymentIntentId }, request.log);
  if (admitted.kind === 'replayed') {
    limiter.refund(request.ip);
  }
  if (admitted.webToken !== null) {
    setWebSessionCookie(reply, admitted.webToken, dependencies.secureCookies);
  }
  scheduleEntryLinkEmail(exchange, dependencies.visitorEmails, { admitted, lotName: entry.gate.lotName });
  return reply.status(CREATED).send({ spot: admitted.spot, barrierOpened: true });
}

interface AdmittedVisit {
  readonly admitted: WebAdmittedEntry;
  readonly lotName: string;
}

// #58: only the entry that opened the barrier sends the link; a replayed answer already did.
function scheduleEntryLinkEmail({ request, entryEmails }: EnterExchange, visitorEmails: VisitorEmails | null, { admitted, lotName }: AdmittedVisit): void {
  if (visitorEmails === null || admitted.kind !== 'opened' || admitted.webToken === null) {
    return;
  }
  const link = { paymentIntentId: request.body.paymentIntentId, spot: admitted.spot, lotName, token: admitted.webToken };
  entryEmails.schedule(request, () => deliverQuietly(() => visitorEmails.sendEntryLink(link), { sessionId: admitted.sessionId, log: request.log, subject: 'session link email' }));
}

function checkedEntry(qrContent: string, { gates, clock }: WebEntryRouteDependencies): Promise<WebEligibleEntry> {
  return checkWebEntry(gates, { qrContent, now: clock() });
}

function paymentsOf({ payments }: WebEntryRouteDependencies): WebPayments {
  if (payments === null) {
    throw new WebEntryRefusedError('PAYMENTS_UNAVAILABLE');
  }
  return payments;
}

function requireAllowed(limiter: SlidingWindowLimiter, address: string): void {
  if (!limiter.allow(address)) {
    throw new WebEntryRefusedError('TOO_MANY_ENTRIES');
  }
}

function tariffOf({ pricing }: WebEligibleEntry) {
  return { incrementCents: pricing.incrementCents, incrementMinutes: pricing.incrementMinutes, dailyCapCents: pricing.dailyCapCents };
}
