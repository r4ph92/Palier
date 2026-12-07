// A plain-text email to the address Stripe holds for the visitor's payment. Neither the address nor the body is ever stored or logged.
export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

// Port for the email provider (Postmark by default, decision 060); MESSAGE_DELIVERY=captured stands in for it until the account exists.
export interface EmailSender {
  send(email: Email): Promise<void>;
}
