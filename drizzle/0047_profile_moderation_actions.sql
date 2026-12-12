ALTER TYPE "public"."moderation_action" ADD VALUE 'bump_profile' BEFORE 'grant';--> statement-breakpoint
ALTER TYPE "public"."moderation_action" ADD VALUE 'delete_profile_content' BEFORE 'grant';--> statement-breakpoint
ALTER TABLE "profiles" DROP CONSTRAINT "profiles_bio_length_check";--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD COLUMN "profile_fields" text[];--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_bio_length_check" CHECK (char_length("profiles"."bio") = 0 or char_length("profiles"."bio") between 10 and 500);