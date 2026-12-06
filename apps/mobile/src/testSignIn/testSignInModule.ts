import { createElement } from 'react';
import { HttpTestSignInClient } from './HttpTestSignInClient';
import type { TestSignIn, TestSignInModule } from './TestSignIn';
import { TestSignInSection } from './TestSignInSection';

function createTestSignIn(baseUrl: string): TestSignIn {
  const client = new HttpTestSignInClient({ baseUrl });
  return { Section: ({ onSignedIn }) => createElement(TestSignInSection, { client, onSignedIn }) };
}

export const testSignInModule: TestSignInModule = { createTestSignIn };
