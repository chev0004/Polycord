ALTER TABLE "sponsors" RENAME COLUMN "alt_en" TO "alt";--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "alt_language" varchar(16) DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "sponsors" ALTER COLUMN "alt_language" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "alt_translations" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "sponsors" SET "alt_translations" = jsonb_build_object('ja', "alt_ja");--> statement-breakpoint
ALTER TABLE "sponsors" DROP COLUMN "alt_ja";
