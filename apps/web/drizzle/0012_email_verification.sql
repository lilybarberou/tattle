ALTER TABLE "user" ADD COLUMN "terms_accepted_at" timestamp;--> statement-breakpoint
-- Accounts created before email verification existed keep signing in when a
-- server turns EMAIL_VERIFICATION on: they count as verified.
UPDATE "user" SET "email_verified" = true WHERE "email_verified" = false;
