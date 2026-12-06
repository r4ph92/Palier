import { TestSignInSection } from '../src/testSignIn/TestSignInSection';
import type { TestSignIn } from '../src/testSignIn/TestSignIn';
import type { TestSignInClient } from '../src/testSignIn/TestSignInClient';

export function fakeTestSignIn(client: TestSignInClient): TestSignIn {
  return { Section: ({ onSignedIn }) => <TestSignInSection client={client} onSignedIn={onSignedIn} /> };
}
