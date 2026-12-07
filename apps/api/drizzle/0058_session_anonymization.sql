ALTER TABLE "parking_session" DROP CONSTRAINT "parking_session_identity_complete";--> statement-breakpoint
ALTER TABLE "parking_session" ADD COLUMN "anonymized_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "parking_session_awaiting_anonymization_index" ON "parking_session" USING btree (coalesce("exit_at", "cancelled_at")) WHERE "parking_session"."anonymized_at" is null;--> statement-breakpoint
ALTER TABLE "parking_session" ADD CONSTRAINT "parking_session_identity_complete" CHECK ((anonymized_at is null and identity_kind = 'ACCOUNT' and user_id is not null and plate is not null and web_token_hash is null)
  or (anonymized_at is null and identity_kind = 'WEB' and user_id is null and vehicle_id is null and plate is null
    and web_token_hash is not null and stripe_customer_id is not null and payment_intent_id is not null)
  or (anonymized_at is not null and user_id is null and vehicle_id is null and plate is null and web_token_hash is null
    and stripe_customer_id is null and payment_intent_id is null and card_last4 is null and consumed_spot_hold_id is null));