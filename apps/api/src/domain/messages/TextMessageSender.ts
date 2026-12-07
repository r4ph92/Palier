// A text to one North American number, in E.164 (+1 and 10 digits). Neither the number nor the body is ever stored or logged.
export interface TextMessage {
  readonly to: string;
  readonly body: string;
}

// Port for the text provider (Twilio by default, decision 060); MESSAGE_DELIVERY=captured stands in for it until the account exists.
export interface TextMessageSender {
  send(message: TextMessage): Promise<void>;
}
