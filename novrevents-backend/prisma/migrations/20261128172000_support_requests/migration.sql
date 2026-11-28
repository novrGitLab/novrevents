CREATE TYPE "SupportStatus" AS ENUM ('NEW','CONTACTED','CLOSED');
CREATE TABLE "support_requests" (
  "id" UUID PRIMARY KEY, "reference" TEXT NOT NULL UNIQUE, "kind" TEXT NOT NULL, "topic" TEXT NOT NULL,
  "name" TEXT NOT NULL, "email" TEXT NOT NULL, "details" TEXT NOT NULL, "event_code" TEXT,
  "ticket_suffix" TEXT, "payment_reference" TEXT, "status" "SupportStatus" NOT NULL DEFAULT 'NEW',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "support_requests_status_created_at_idx" ON "support_requests"("status","created_at");
