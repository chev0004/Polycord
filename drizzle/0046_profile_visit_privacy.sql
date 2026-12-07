ALTER TABLE "user_settings" ALTER COLUMN "hide_profile_visits" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "hide_profile_visits" DROP NOT NULL;--> statement-breakpoint
UPDATE "user_settings" SET "hide_profile_visits" = NULL WHERE "hide_profile_visits" = false;
