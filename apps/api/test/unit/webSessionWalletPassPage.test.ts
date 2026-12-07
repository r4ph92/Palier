// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { ApiResponse } from '../../src/http/web/page/entryApi.js';
import { renderSession } from '../../src/http/web/page/sessionRender.js';
import { notFound, openSession, showSession } from './fakes/webSessionPage.ts';

const offering = (walletPass: string, session: object = openSession): ApiResponse => ({ status: 200, body: { session, textLink: false, walletPass } });

// #60: the pass button under the session's figures, shown only when the API offers it (decision 061).
describe('web session page Wallet pass button', () => {
  it('says « Ajouter à Apple Wallet » and links to the French pass with a real certificate', () => {
    const page = showSession(offering('signed'));

    expect(page.walletPassRow.hidden).toBe(false);
    expect(page.walletPass.textContent).toBe('Ajouter à Apple Wallet');
    expect(page.walletPass.getAttribute('href')).toBe('/v1/web/session/pass?language=fr');
  });

  it('says « Passe Wallet (test) » with the development signer', () => {
    const page = showSession(offering('test'));

    expect(page.walletPass.textContent).toBe('Passe Wallet (test)');
  });

  it.each([
    ['signed', 'Add to Apple Wallet'],
    ['test', 'Wallet pass (test)'],
  ])('reads in English and links to the English pass (%s)', (offer, label) => {
    const page = showSession(offering(offer), 'en');

    expect(page.walletPass.textContent).toBe(label);
    expect(page.walletPass.getAttribute('href')).toBe('/v1/web/session/pass?language=en');
  });

  it.each([
    ['the API offers none', offering('none')],
    ['the session is not found', notFound],
    ['the session ended', offering('signed', { kind: 'ended', lotName: 'Parking Démo' })],
    ['the server is unreachable', { status: 0, body: {} }],
  ])('has no button when %s', (_case, response) => {
    expect(showSession(response).walletPassRow.hidden).toBe(true);
  });

  it('hides the button again when the minute’s refresh finds the session closed', () => {
    const page = showSession(offering('signed'));

    renderSession(page, 'fr', offering('none', { kind: 'receipt-pending', lotName: 'Parking Démo' }));

    expect(page.walletPassRow.hidden).toBe(true);
  });

  it('names the Wallet pass among the ways to find the session when it is not found', () => {
    const page = showSession(notFound);

    expect(page.hint.textContent).toBe('Seuls le navigateur qui a servi à entrer, le lien reçu par texto et votre passe Wallet retrouvent la session, pendant 30 jours.');
  });
});
