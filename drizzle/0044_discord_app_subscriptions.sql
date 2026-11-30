CREATE TABLE "discord_app_subscriptions" (
	"entitlement_id" varchar(32) PRIMARY KEY NOT NULL,
	"discord_user_id" varchar(32) NOT NULL,
	"ends_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "discord_app_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "discord_app_subscribed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "discord_app_until" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "discord_app_subscriptions_discord_user_id_idx" ON "discord_app_subscriptions" USING btree ("discord_user_id");