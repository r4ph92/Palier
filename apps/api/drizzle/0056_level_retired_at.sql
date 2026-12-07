ALTER TABLE "level" DROP CONSTRAINT "level_lot_id_code_unique";--> statement-breakpoint
ALTER TABLE "level" ADD COLUMN "retired_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "level_lot_id_code_unique" ON "level" USING btree ("lot_id","code") WHERE "level"."retired_at" is null;