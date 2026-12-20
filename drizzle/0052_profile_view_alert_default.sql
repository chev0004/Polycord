ALTER TABLE "user_settings" ALTER COLUMN "profile_view_alert" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "profile_view_alert" DROP NOT NULL;--> statement-breakpoint
UPDATE "user_settings" SET "profile_view_alert" = NULL WHERE "profile_view_alert" = false;
