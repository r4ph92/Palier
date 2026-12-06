ALTER TABLE "aisle" DROP CONSTRAINT "aisle_level_id_code_unique";--> statement-breakpoint
ALTER TABLE "aisle" DROP CONSTRAINT "aisle_lot_id_beacon_minor_unique";--> statement-breakpoint
ALTER TABLE "aisle" ADD COLUMN "retired_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "aisle_level_id_code_unique" ON "aisle" USING btree ("level_id","code") WHERE "aisle"."retired_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "aisle_lot_id_beacon_minor_unique" ON "aisle" USING btree ("lot_id","beacon_minor") WHERE "aisle"."retired_at" is null;--> statement-breakpoint
ALTER TABLE "aisle" ADD CONSTRAINT "aisle_exit_lane_never_retired" CHECK ("aisle"."retired_at" is null or not "aisle"."is_exit_lane");