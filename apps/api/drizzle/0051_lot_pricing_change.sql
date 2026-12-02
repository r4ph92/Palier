CREATE TABLE "lot_pricing_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_by_user_id" uuid NOT NULL,
	"changed_by_name" text NOT NULL,
	"previous_increment_cents" integer,
	"previous_increment_minutes" integer,
	"previous_daily_cap_cents" integer,
	"previous_hold_quota" integer,
	"new_increment_cents" integer NOT NULL,
	"new_increment_minutes" integer NOT NULL,
	"new_daily_cap_cents" integer NOT NULL,
	"new_hold_quota" integer NOT NULL,
	CONSTRAINT "lot_pricing_change_previous_complete" CHECK (num_nulls("lot_pricing_change"."previous_increment_cents", "lot_pricing_change"."previous_increment_minutes", "lot_pricing_change"."previous_daily_cap_cents", "lot_pricing_change"."previous_hold_quota") in (0, 4))
);
--> statement-breakpoint
ALTER TABLE "lot_pricing_change" ADD CONSTRAINT "lot_pricing_change_lot_id_parking_lot_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."parking_lot"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot_pricing_change" ADD CONSTRAINT "lot_pricing_change_changed_by_user_id_app_user_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lot_pricing_change_lot_id_changed_at_index" ON "lot_pricing_change" USING btree ("lot_id","changed_at");