import { describe, expect, it } from 'vitest';
import { composeMessaging } from '../../src/composeMessaging.ts';
import { readWebOrigin } from '../../src/config/environment.ts';
import { readMessageDelivery } from '../../src/config/messageDelivery.ts';
import { northAmericanPhoneNumber } from '../../src/domain/messages/northAmericanPhoneNumber.ts';
import { CAPTURED_MESSAGE_LIMIT, MessageCapture } from '../../src/infrastructure/messages/MessageCapture.ts';

const clock = () => new Date('2026-12-06T13:00:00.000Z');

describe('readMessageDelivery', () => {
  it.each([{}, { MESSAGE_DELIVERY: '' }, { MESSAGE_DELIVERY: 'none' }])('delivers nothing by default (%o)', (variables) => {
    expect(readMessageDelivery({ NODE_ENV: 'production', ...variables })).toBe('none');
  });

  it.each(['development', 'test'])('captures messages when NODE_ENV is %s', (environment) => {
    expect(readMessageDelivery({ NODE_ENV: environment, MESSAGE_DELIVERY: 'captured' })).toBe('captured');
  });

  it.each([{ NODE_ENV: 'production' }, {}])('refuses to start capturing outside development and test (%o)', (variables) => {
    expect(() => readMessageDelivery({ ...variables, MESSAGE_DELIVERY: 'captured' })).toThrow(/only allowed/);
  });

  it('refuses an unknown delivery', () => {
    expect(() => readMessageDelivery({ NODE_ENV: 'development', MESSAGE_DELIVERY: 'twilio' })).toThrow(/must be one of none, captured/);
  });
});

describe('readWebOrigin', () => {
  it('keeps only the origin of the address', () => {
    expect(readWebOrigin({ WEB_ORIGIN: 'https://palier.app/anything?x=1' })).toBe('https://palier.app');
  });

  it('is null when unset', () => {
    expect(readWebOrigin({ WEB_ORIGIN: '' })).toBeNull();
  });

  it.each(['palier.app', 'javascript:alert(1)'])('refuses « %s »', (rawOrigin) => {
    expect(() => readWebOrigin({ WEB_ORIGIN: rawOrigin })).toThrow(/http\(s\) address/);
  });
});

describe('composeMessaging', () => {
  it('sends nothing and serves no capture with none', () => {
    expect(composeMessaging({ delivery: 'none', webOrigin: null, clock })).toEqual({ capture: undefined, webSessions: null });
  });

  it('refuses to capture without WEB_ORIGIN, which every link starts with', () => {
    expect(() => composeMessaging({ delivery: 'captured', webOrigin: null, clock })).toThrow(/WEB_ORIGIN is required/);
  });

  it('captures what the text sender sends', async () => {
    const { capture, webSessions } = composeMessaging({ delivery: 'captured', webOrigin: 'https://palier.app', clock });

    await webSessions?.texts.send({ to: '+15145550142', body: 'Palier' });

    expect(capture?.recent()).toEqual([{ channel: 'text', to: '+15145550142', body: 'Palier', sentAt: '2026-12-06T13:00:00.000Z' }]);
  });
});

describe('captured emails', () => {
  // #58: the subject shows beside the body, as the provider would send it.
  it('captures what the email sender sends, subject included', async () => {
    const { capture, webSessions } = composeMessaging({ delivery: 'captured', webOrigin: 'https://palier.app', clock });

    await webSessions?.emails.send({ to: 'visiteur@palier.test', subject: 'Votre place A-1 à Parking Démo', body: 'Palier' });

    expect(capture?.recent()).toEqual([
      { channel: 'email', to: 'visiteur@palier.test', subject: 'Votre place A-1 à Parking Démo', body: 'Palier', sentAt: '2026-12-06T13:00:00.000Z' },
    ]);
  });
});

describe('MessageCapture', () => {
  it('keeps the last 50 messages, newest first', () => {
    const capture = new MessageCapture(clock);
    for (let index = 1; index <= CAPTURED_MESSAGE_LIMIT + 5; index++) {
      capture.capture({ channel: 'text', to: '+15145550142', body: `message ${index}` });
    }

    const recent = capture.recent();

    expect(recent).toHaveLength(50);
    expect(recent[0]?.body).toBe('message 55');
    expect(recent.at(-1)?.body).toBe('message 6');
  });
});

describe('northAmericanPhoneNumber', () => {
  it.each(['514 555-0142', '(514) 555-0142', '514.555.0142', '5145550142', '1 514 555 0142', '+1 514-555-0142'])('reads « %s » as +15145550142', (rawNumber) => {
    expect(northAmericanPhoneNumber(rawNumber)).toBe('+15145550142');
  });

  it.each(['12345', '+33612345678', '+1 033 555 0142', '514 055 0142', '514 555 01420', '2 514 555 0142', 'cinq un quatre', ''])('refuses « %s »', (rawNumber) => {
    expect(northAmericanPhoneNumber(rawNumber)).toBeNull();
  });
});
