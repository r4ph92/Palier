CREATE TYPE "public"."session_identity_kind" AS ENUM('ACCOUNT', 'WEB');--> statement-breakpoint
ALTER TABLE "parking_session" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_session" ALTER COLUMN "plate" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_session" ADD COLUMN "identity_kind" "session_identity_kind" DEFAULT 'ACCOUNT' NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_session" ADD COLUMN "web_token_hash" text;--> statement-breakpoint
ALTER TABLE "parking_session" ADD COLUMN "stripe_customer_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "parking_session_web_payment_intent_index" ON "parking_session" USING btree ("payment_intent_id") WHERE "parking_session"."identity_kind" = 'WEB';--> statement-breakpoint
CREATE UNIQUE INDEX "parking_session_web_token_hash_index" ON "parking_session" USING btree ("web_token_hash");--> statement-breakpoint
ALTER TABLE "parking_session" ADD CONSTRAINT "parking_session_identity_complete" CHECK ((identity_kind = 'ACCOUNT' and user_id is not null and plate is not null and web_token_hash is null)
  or (identity_kind = 'WEB' and user_id is null and vehicle_id is null and plate is null
    and web_token_hash is not null and stripe_customer_id is not null and payment_intent_id is not null));