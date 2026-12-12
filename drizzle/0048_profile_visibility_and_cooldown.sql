ALTER TABLE "profiles" ADD COLUMN "requires_profile_save" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "last_member_bump_at" timestamp with time zone;--> statement-breakpoint
UPDATE "profiles" SET "last_member_bump_at" = "last_bumped_at" WHERE "last_bumped_at" IS NOT NULL;
