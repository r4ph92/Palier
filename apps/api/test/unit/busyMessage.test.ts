import { describe, expect, it } from 'vitest';
import { SENDING_MESSAGE, busyMessageForToggle, withoutBusyMessage } from '../../src/http/demo/busyMessage.js';
import { messageText } from '../../src/http/demo/consoleText.js';

describe('busyMessageForToggle', () => {
  it('says sending when the toggle starts from the online state', () => {
    expect(busyMessageForToggle({ kind: 'online' })).toBe(SENDING_MESSAGE);
  });

  it.each(['offline', 'blocked'])('says replaying when the toggle leaves the %s state', (kind) => {
    expect(busyMessageForToggle({ kind })).toMatchObject({ key: 'replaying', isError: false });
  });

  it('words the sending message in French and English', () => {
    expect(messageText('fr', SENDING_MESSAGE)).toBe('Envoi…');
    expect(messageText('en', SENDING_MESSAGE)).toBe('Sending…');
  });
});

describe('withoutBusyMessage', () => {
  it('clears the sending and replaying messages', () => {
    expect(withoutBusyMessage(SENDING_MESSAGE)).toBeNull();
    expect(withoutBusyMessage(busyMessageForToggle({ kind: 'offline' }))).toBeNull();
  });

  it('keeps a result message written while the request ran', () => {
    const result = { key: 'readerOpened', isError: false } as const;

    expect(withoutBusyMessage(result)).toBe(result);
  });

  it('keeps a message with no key and an empty message', () => {
    const armed = { datedKey: 'armed', at: new Date(), isError: false } as const;

    expect(withoutBusyMessage(armed)).toBe(armed);
    expect(withoutBusyMessage(null)).toBeNull();
  });
});
