import type { ComponentType } from 'react';

export interface TestSignInSectionProps {
  readonly onSignedIn: (token: string) => Promise<void>;
}

export interface TestSignIn {
  readonly Section: ComponentType<TestSignInSectionProps>;
}

export interface TestSignInModule {
  createTestSignIn(baseUrl: string): TestSignIn;
}
