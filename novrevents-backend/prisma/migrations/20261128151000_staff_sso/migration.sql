ALTER TABLE "users" ADD COLUMN "zoho_subject" TEXT;
CREATE UNIQUE INDEX "users_zoho_subject_key" ON "users"("zoho_subject");
ALTER TABLE "sessions" ADD COLUMN "staff_sso" BOOLEAN NOT NULL DEFAULT false;
