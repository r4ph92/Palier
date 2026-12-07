import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type { StaticAsset } from '../staticAssets.ts';
import { WEB_PAGE_ASSETS, webPageAssetUrls } from './webPageAssets.ts';

// Stripe.js and its frames come from Stripe (its documented CSP); everything else from this server. The page is never framed.
export const WEB_PAGE_SECURITY_HEADERS = {
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'self' https://js.stripe.com https://*.js.stripe.com",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' https://*.stripe.com",
    "connect-src 'self' https://api.stripe.com",
    "frame-src https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  // The QR token is in the page's address: no other site learns it from a referrer.
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
} as const;

// Read at the first request, so a server whose page is never opened never needs the font packages.
export function registerWebPageRoutes(server: FastifyInstance): void {
  for (const [fileName, asset] of Object.entries(WEB_PAGE_ASSETS)) {
    const content = onceRead(asset);
    for (const url of webPageAssetUrls(fileName)) {
      server.get(url, async (_request, reply) => reply.headers(WEB_PAGE_SECURITY_HEADERS).type(asset.contentType).send(await content()));
    }
  }
}

function onceRead(asset: StaticAsset): () => Promise<Buffer> {
  let content: Promise<Buffer> | undefined;
  return () => {
    content ??= readFile(asset.location());
    return content;
  };
}
