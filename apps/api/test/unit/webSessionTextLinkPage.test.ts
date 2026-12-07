// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiResponse } from '../../src/http/web/page/entryApi.js';
import { sessionTranslations } from '../../src/http/web/page/sessionText.js';
import { findTextLinkForm, submitTextLink } from '../../src/http/web/page/sessionTextLink.js';
import { found, loadSessionPage, notFound, openSession, showSession } from './fakes/webSessionPage.ts';

const TOKEN = 'k'.repeat(43);
const answer = (status: number, body: Record<string, unknown> = {}): ApiResponse => ({ status, body });
const visible = (element: HTMLElement) => !element.hidden;

function textLinkForm(language: 'fr' | 'en' = 'fr') {
  showSession(found(openSession, true), language);
  return findTextLinkForm(document);
}

// #59: « Recevoir le lien par texto » under the session's figures.
describe('web session page text form', () => {
  it('shows the field, its note and « Envoyer » when the API offers a text', () => {
    const { form, phone, send } = textLinkForm();

    expect(visible(form)).toBe(true);
    expect(form.querySelector('label')?.textContent).toBe('Recevoir le lien par texto');
    expect(form.querySelector('label')?.htmlFor).toBe(phone.id);
    expect(document.getElementById('phone-note')?.textContent).toBe('Votre numéro sert à envoyer ce texto une seule fois. Palier ne le conserve pas.');
    expect(phone.getAttribute('aria-describedby')).toContain('phone-note');
    expect(phone.type).toBe('tel');
    expect(send.textContent).toBe('Envoyer');
  });

  it.each([
    ['the API offers none', found(openSession, false)],
    ['the session is not found', notFound],
    ['the session ended', found({ kind: 'ended', lotName: 'Parking Démo' }, true)],
  ])('has no form when %s', (_case, response) => {
    showSession(response);

    expect(visible(findTextLinkForm(document).form)).toBe(false);
  });

  it('sends the number and the page’s language, says « Texto envoyé » and empties the field', async () => {
    const textLink = textLinkForm();
    textLink.phone.value = '514 555-0142';
    const sendTextLink = vi.fn(() => Promise.resolve(answer(202)));

    await submitTextLink(textLink, 'fr', sendTextLink);

    expect(sendTextLink).toHaveBeenCalledWith({ phone: '514 555-0142', language: 'fr' });
    expect(textLink.status.textContent).toBe('Texto envoyé');
    expect(textLink.phone.value).toBe('');
    expect(textLink.send.disabled).toBe(false);
  });

  it('says « Numéro invalide. Entrez un numéro à 10 chiffres. » and marks the field', async () => {
    const textLink = textLinkForm();
    textLink.phone.value = '12345';

    await submitTextLink(textLink, 'fr', () => Promise.resolve(answer(400, { error: 'INVALID_PHONE' })));

    expect(textLink.status.textContent).toBe('Numéro invalide. Entrez un numéro à 10 chiffres.');
    expect(textLink.status.classList.contains('is-refusal')).toBe(true);
    expect(textLink.phone.getAttribute('aria-invalid')).toBe('true');
    expect(textLink.phone.value).toBe('12345');
  });

  it('says « Trop de textos envoyés. Réessayez plus tard. » past the limit', async () => {
    const textLink = textLinkForm();

    await submitTextLink(textLink, 'fr', () => Promise.resolve(answer(429, { error: 'TOO_MANY_TEXTS' })));

    expect(textLink.status.textContent).toBe('Trop de textos envoyés. Réessayez plus tard.');
  });

  it('says the text could not leave when the server cannot send one', async () => {
    const textLink = textLinkForm();

    await submitTextLink(textLink, 'fr', () => Promise.resolve(answer(0)));

    expect(textLink.status.textContent).toBe(sessionTranslations.fr.textLinkFailed);
  });

  it('reads in English on an English browser', async () => {
    const textLink = textLinkForm('en');

    expect(textLink.form.querySelector('label')?.textContent).toBe('Get the link by text');
    expect(document.getElementById('phone-note')?.textContent).toBe('Your number is used to send this text once. Palier does not keep it.');
    expect(textLink.send.textContent).toBe('Send');
    await submitTextLink(textLink, 'en', () => Promise.resolve(answer(400, { error: 'INVALID_PHONE' })));
    expect(textLink.status.textContent).toBe('Invalid number. Enter a 10-digit number.');
    await submitTextLink(textLink, 'en', () => Promise.resolve(answer(429, { error: 'TOO_MANY_TEXTS' })));
    expect(textLink.status.textContent).toBe('Too many texts sent. Try again later.');
    await submitTextLink(textLink, 'en', () => Promise.resolve(answer(202)));
    expect(textLink.status.textContent).toBe('Text sent');
  });
});

// #59, 057 addendum: the texted link /session#<token> hands its token to the API, then reads the session by the cookie.
describe('web session page opened from a texted link', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function openLink(claimStatus: number) {
    loadSessionPage();
    window.history.replaceState({}, '', `/session#${TOKEN}`);
    vi.stubGlobal('navigator', { languages: ['fr-CA'] });
    const fetchStub = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
      Promise.resolve(url.endsWith('/claim') ? new Response(null, { status: claimStatus }) : new Response(JSON.stringify({ session: openSession, textLink: true }), { status: 200 })),
    );
    vi.stubGlobal('fetch', fetchStub);
    await import('../../src/http/web/page/sessionPage.js');
    return fetchStub;
  }

  it('claims the token, drops it from the address and shows the session', async () => {
    const fetchStub = await openLink(204);

    expect(fetchStub.mock.calls.map(([url, init]) => [url, init?.body])).toEqual([
      ['/v1/web/session/claim', JSON.stringify({ token: TOKEN })],
      ['/v1/web/session', undefined],
    ]);
    expect(window.location.pathname + window.location.hash).toBe('/session');
    expect(document.getElementById('heading')?.textContent).toBe('Parking Démo');
  });

  it('shows « Session introuvable » for a token the API does not know, without reading any session', async () => {
    const fetchStub = await openLink(404);

    expect(fetchStub.mock.calls.map(([url]) => url)).toEqual(['/v1/web/session/claim']);
    expect(document.getElementById('heading')?.textContent).toBe('Session introuvable');
    expect(window.location.hash).toBe('');
  });
});
