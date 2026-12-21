CREATE OR REPLACE FUNCTION "bot_card"."changed_profiles"(since timestamptz)
RETURNS SETOF text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT u.discord_user_id::text
  FROM public.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE p.is_public
    AND NOT p.hidden_by_moderation
    AND NOT u.is_synthetic
    AND u.banned_at IS NULL
    AND (u.suspended_until IS NULL OR u.suspended_until < pg_catalog.now())
    AND GREATEST(u.updated_at, p.updated_at) > since
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "bot_card"."changed_profiles"(timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "bot_card"."changed_profiles"(timestamptz) TO "bot_card_reader";--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION bot_card.changed_profiles(timestamptz) FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
