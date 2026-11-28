CREATE TABLE "event_add_ons" (
  "id" uuid PRIMARY KEY,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "price_kobo" integer NOT NULL CHECK ("price_kobo" >= 0),
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "event_add_ons_event_id_is_active_idx" ON "event_add_ons"("event_id","is_active");
ALTER TABLE "registrations" ADD COLUMN "add_on_items" jsonb NOT NULL DEFAULT '[]';
