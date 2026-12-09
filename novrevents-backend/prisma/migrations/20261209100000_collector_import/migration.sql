CREATE TABLE "imported_events" (
 "id" UUID NOT NULL, "identity" TEXT NOT NULL, "source_id" TEXT NOT NULL, "source_url" TEXT NOT NULL,
 "title" TEXT NOT NULL, "description" TEXT NOT NULL DEFAULT '', "starts_at" TIMESTAMPTZ(3) NOT NULL,
 "ends_at" TIMESTAMPTZ(3), "date_precision" TEXT NOT NULL, "city" TEXT, "region" TEXT, "country" TEXT NOT NULL,
 "venue" TEXT, "organizer" TEXT, "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT "imported_events_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "imported_events_precision_check" CHECK ("date_precision" IN ('date','datetime')),
 CONSTRAINT "imported_events_country_check" CHECK ("country" = 'NG')
);
CREATE UNIQUE INDEX "imported_events_identity_key" ON "imported_events"("identity");
CREATE INDEX "imported_events_starts_at_idx" ON "imported_events"("starts_at");
