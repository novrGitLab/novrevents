ALTER TABLE "sessions" ADD COLUMN "mfa_pending" BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE "authenticators" ("user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "staff" BOOLEAN NOT NULL, "sealed" TEXT NOT NULL, "confirmed" BOOLEAN NOT NULL DEFAULT FALSE, "last_step" BIGINT NOT NULL DEFAULT -1, "enrollment_session" UUID NOT NULL, PRIMARY KEY ("user_id","staff"));
