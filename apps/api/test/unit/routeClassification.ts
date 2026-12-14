import { DEMO_ASSETS, demoAssetUrl } from '../../src/http/demo/demoAssets.ts';
import { DEMO_MESSAGES_URL } from '../../src/http/demo/demoMessageRoutes.ts';
import { WEB_PAGE_ASSETS, webPageAssetUrls } from '../../src/http/web/webPageAssets.ts';

// Gated routes refuse a driver who has not accepted the current notice. Exempt routes never check consent.
// The server must register exactly these routes, so a new route fails until it is listed here or in DASHBOARD_ROUTES.
export const GATED = [
  'GET /v1/lots',
  'GET /v1/me/vehicles',
  'POST /v1/me/vehicles',
  'GET /v1/me/vehicles/:id',
  'PATCH /v1/me/vehicles/:id',
  'POST /v1/me/vehicles/:id/default',
  'DELETE /v1/me/vehicles/:id',
  'GET /v1/me/payment-method',
  'GET /v1/me/receipts',
  'GET /v1/me/receipts/:sessionId',
  'PUT /v1/me/payment-method',
  'POST /v1/me/setup-intent',
  'POST /v1/entries',
  'POST /v1/entries/quote',
  'GET /v1/entries/:sessionId',
  'GET /v1/me/session',
  'POST /v1/entries/:sessionId/exit',
  'POST /v1/entries/:sessionId/exit-beacon',
  'POST /v1/entries/:sessionId/parked',
  'POST /v1/entries/:sessionId/spot',
  'POST /v1/entries/:sessionId/spot-taken',
  'POST /v1/lots/:id/holds',
  'GET /v1/me/hold',
  'DELETE /v1/holds/:id',
  'PUT /v1/me/name',
];

// The test routes exist only in test environments and take no driver token.
export const TEST_ROUTES = [
  'GET /v1/test/drivers',
  'POST /v1/test/sign-in',
  'GET /v1/test/clock',
  'PUT /v1/test/clock',
  'DELETE /v1/test/clock',
  'PUT /v1/test/sessions/:sessionId/entered-at',
];

// Apple and Google sign-in take no driver token: they issue one, and the notice comes after.
const SIGN_IN_ROUTES = ['POST /v1/sign-in/apple', 'POST /v1/sign-in/google'];

const DRIVER_EXEMPT = ['GET /v1/me', 'POST /v1/consent', 'POST /v1/sign-out', ...SIGN_IN_ROUTES, ...TEST_ROUTES];

// Gate controllers sign with a device key, never a driver token: there is no driver whose consent could be checked.
const GATE_DEVICE_ROUTES = [
  'GET /v1/gates/me',
  'GET /v1/gates/me/commands',
  'POST /v1/gates/:id/passage',
  'POST /v1/gates/:id/passages/replay',
  'POST /v1/gates/:id/identify',
  'POST /v1/gates/:id/presence',
  'POST /v1/gates/:id/heartbeat',
  'POST /v1/gates/:id/beacons/:minor/battery',
  'POST /v1/gates/:id/test-passage',
];

// The demo console is static files served only in demo mode; it reaches data through the gate routes with a device key.
const DEMO_CONSOLE_ROUTES = Object.keys(DEMO_ASSETS).map((fileName) => `GET ${demoAssetUrl(fileName)}`);
// Only with MESSAGE_DELIVERY=captured, itself refused outside development and test: what a provider would have sent (decision 060).
const DEMO_MESSAGE_ROUTES = [`GET ${DEMO_MESSAGES_URL}`];

// Stripe calls the webhook with no driver token and no cookie: its signature is the only credential, checked in the route.
const STRIPE_WEBHOOK_ROUTES = ['POST /v1/stripe/webhook'];

// The visitor without the app has no account, so no driver token and no consent: the signed QR is the only credential (decision 054).
const WEB_ENTRY_ROUTES = ['POST /v1/web/entries/quote', 'POST /v1/web/entries/payment', 'POST /v1/web/entries'];
// #56: the visitor's cookie is the only credential; it finds that browser's own session and nothing else.
// #59: the claim takes a texted link's token, the text takes the cookie; neither has a driver.
// #60: the Wallet pass takes the cookie only, like the page.
const WEB_SESSION_ROUTES = ['GET /v1/web/session', 'POST /v1/web/session/claim', 'POST /v1/web/session/link-text', 'GET /v1/web/session/pass'];
// #57: the exit QR captures for the session its cookie names, never another; the QR and the cookie are its only credentials.
const WEB_EXIT_ROUTES = ['POST /v1/web/exits'];
const WEB_PAGE_ROUTES = Object.keys(WEB_PAGE_ASSETS).flatMap((fileName) => webPageAssetUrls(fileName).map((url) => `GET ${url}`));

export const EXEMPT = [
  ...DRIVER_EXEMPT,
  ...GATE_DEVICE_ROUTES,
  ...DEMO_CONSOLE_ROUTES,
  ...DEMO_MESSAGE_ROUTES,
  ...STRIPE_WEBHOOK_ROUTES,
  ...WEB_ENTRY_ROUTES,
  ...WEB_SESSION_ROUTES,
  ...WEB_EXIT_ROUTES,
  ...WEB_PAGE_ROUTES,
];

// Dashboard routes read the dashboard cookie, never a driver token: consent does not apply, a dashboard session does.
export const DASHBOARD_PROTECTED = [
  'GET /v1/dashboard/me',
  'POST /v1/dashboard/operators',
  'GET /v1/dashboard/operators/:id',
  'POST /v1/dashboard/operators/:id/stripe-onboarding',
  'GET /v1/dashboard/lots',
  'GET /v1/dashboard/lots/:id',
  'GET /v1/dashboard/lots/:id/occupancy',
  'GET /v1/dashboard/lots/:id/exits',
  'GET /v1/dashboard/lots/:id/equipment',
  'POST /v1/dashboard/lots',
  'PUT /v1/dashboard/lots/:id/pricing',
  'GET /v1/dashboard/lots/:id/pricing-history',
  'GET /v1/dashboard/lots/:id/map',
  'POST /v1/dashboard/lots/:id/levels',
  'PUT /v1/dashboard/lots/:id/levels/order',
  'POST /v1/dashboard/lots/:id/levels/:levelId/aisles',
  'PUT /v1/dashboard/lots/:id/levels/:levelId',
  'PUT /v1/dashboard/lots/:id/aisles/:aisleId',
  'PUT /v1/dashboard/lots/:id/aisles/:aisleId/beacon-battery',
  'PUT /v1/dashboard/lots/:id/aisles/:aisleId/beacon-minor',
  'DELETE /v1/dashboard/lots/:id/aisles/:aisleId',
  'DELETE /v1/dashboard/lots/:id/levels/:levelId',
  'GET /v1/dashboard/lots/:id/aisles/:aisleId/spots',
  'POST /v1/dashboard/lots/:id/aisles/:aisleId/spots',
  'PUT /v1/dashboard/lots/:id/spots/:spotId',
  'DELETE /v1/dashboard/lots/:id/spots/:spotId',
  'PUT /v1/dashboard/lots/:id/spots/:spotId/service',
  'GET /v1/dashboard/lots/:id/spots-to-check',
  'POST /v1/dashboard/lots/:id/spots/:spotId/check-cleared',
  'GET /v1/dashboard/lots/:id/sessions',
  'GET /v1/dashboard/lots/:id/sessions/:sessionId',
  'GET /v1/dashboard/lots/:id/stale-sessions',
  'POST /v1/dashboard/lots/:id/stale-sessions/:sessionId/presence',
  'POST /v1/dashboard/lots/:id/stale-sessions/:sessionId/close',
  'GET /v1/dashboard/lots/:id/gates',
  'POST /v1/dashboard/lots/:id/gates',
  'PUT /v1/dashboard/lots/:id/gates/:gateId',
  'PUT /v1/dashboard/lots/:id/gates/:gateId/entry-aisle',
  'POST /v1/dashboard/lots/:id/gates/:gateId/device-key',
  'POST /v1/dashboard/lots/:id/gates/:gateId/qr-secret',
  'GET /v1/dashboard/lots/:id/gates/:gateId/qr-link',
  'GET /v1/dashboard/lots/:id/publication',
  'PUT /v1/dashboard/lots/:id/online',
  'PUT /v1/dashboard/lots/:id/attestations/wifi',
  'PUT /v1/dashboard/lots/:id/attestations/cellular',
];

const DASHBOARD_OPEN = ['POST /v1/dashboard/sign-out', 'GET /v1/dashboard/test/users', 'POST /v1/dashboard/test/sign-in'];

export const DASHBOARD_ROUTES = [...DASHBOARD_PROTECTED, ...DASHBOARD_OPEN];

const SAMPLE_UUID = '00000000-0000-4000-8000-000000000999';

export function methodOf(route: string): string {
  return route.split(' ')[0] ?? '';
}

export function urlOf(route: string): string {
  return (route.split(' ')[1] ?? '').replace(/:(id|sessionId|levelId|aisleId|spotId|gateId)\b/g, SAMPLE_UUID).replace(':minor', '1');
}

// Only JSON bodies carry an error code: some routes answer with no body, and the console serves HTML, CSS, scripts and fonts.
export function errorOf(response: { readonly body: string; readonly headers: Readonly<Record<string, unknown>> }): string | undefined {
  const contentType = response.headers['content-type'];
  if (typeof contentType !== 'string' || !contentType.startsWith('application/json')) {
    return undefined;
  }
  return (JSON.parse(response.body) as { error?: string }).error;
}
