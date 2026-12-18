CREATE SCHEMA IF NOT EXISTS "bot_card";--> statement-breakpoint
REVOKE ALL ON SCHEMA "bot_card" FROM PUBLIC;--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bot_card_reader') THEN
    CREATE ROLE "bot_card_reader" NOLOGIN;
  END IF;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "bot_card"."profile_card"(target_discord_user_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_build_object(
    'profileId', p.id,
    'discordUserId', u.discord_user_id,
    'displayName', u.display_name,
    'discordUsername', u.discord_username,
    'avatarUrl', u.avatar_url,
    'premiumGrantedUntil', u.premium_granted_until,
    'discordSupporterRole', u.discord_supporter_role,
    'discordPaidUntil', u.discord_paid_until,
    'discordAppSubscribed', u.discord_app_subscribed,
    'discordAppUntil', u.discord_app_until,
    'allowAnonymousCopy', p.allow_anonymous_copy,
    'displayTimezone', p.display_timezone,
    'displayAvailability', p.display_availability,
    'primaryLanguage', p.primary_language,
    'targetLanguage', p.target_language,
    'proficiencyLevel', p.proficiency_level,
    'targetLanguages', COALESCE((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('language', t.language, 'level', t.proficiency_level)
        ORDER BY t.position
      )
      FROM public.profile_target_languages t
      WHERE t.profile_id = p.id
    ), '[]'::jsonb),
    'tags', pg_catalog.to_jsonb(p.tags),
    'country', p.country,
    'timezone', p.timezone,
    'availability', p.availability,
    'availabilityDays', p.availability_days,
    'availabilityFrom', p.availability_from,
    'availabilityTo', p.availability_to,
    'availabilityAnyTime', p.availability_any_time,
    'cardColor', p.card_color,
    'customGradientFrom', p.custom_gradient_from,
    'customGradientTo', p.custom_gradient_to,
    'accentOverride', p.accent_override,
    'discordCard', p.discord_card
  )
  FROM public.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE u.discord_user_id = target_discord_user_id
    AND p.is_public
    AND NOT p.hidden_by_moderation
    AND u.banned_at IS NULL
    AND (u.suspended_until IS NULL OR u.suspended_until < pg_catalog.now())
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "bot_card"."profile_card"(text) FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA "bot_card" TO "bot_card_reader";--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "bot_card"."profile_card"(text) TO "bot_card_reader";--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA bot_card FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON FUNCTION bot_card.profile_card(text) FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
