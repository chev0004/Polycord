ALTER TYPE "public"."moderation_action" ADD VALUE 'premium_purchase';--> statement-breakpoint
CREATE TABLE "discord_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" varchar(32),
	"discord_user_id" varchar(32) NOT NULL,
	"paid_until" timestamp with time zone NOT NULL,
	CONSTRAINT "discord_purchases_message_id_unique" UNIQUE("message_id")
);
--> statement-breakpoint
ALTER TABLE "discord_purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "discord_supporter_roles" (
	"discord_user_id" varchar(32) PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discord_supporter_roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "discord_supporter_role" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "discord_paid_until" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "discord_purchases_discord_user_id_idx" ON "discord_purchases" USING btree ("discord_user_id");