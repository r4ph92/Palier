CREATE TABLE "spot_service_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"spot_id" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_by_user_id" uuid NOT NULL,
	"new_state" "spot_state" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "spot_service_change" ADD CONSTRAINT "spot_service_change_lot_id_parking_lot_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."parking_lot"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spot_service_change" ADD CONSTRAINT "spot_service_change_changed_by_user_id_app_user_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spot_service_change" ADD CONSTRAINT "spot_service_change_spot_in_same_lot_fk" FOREIGN KEY ("spot_id","lot_id") REFERENCES "public"."spot"("id","lot_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spot_service_change_spot_id_changed_at_index" ON "spot_service_change" USING btree ("spot_id","changed_at");