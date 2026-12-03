-- Rock'n'Rolla: public [OWNER] / [ADMIN] role tags
-- Run this script once in Supabase SQL Editor.

ALTER TABLE public.player_settings
ADD COLUMN IF NOT EXISTS show_role_badge boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.get_public_role_badges(p_user_ids uuid[])
RETURNS TABLE (user_id uuid, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.user_id, p.role::text
    FROM public.profiles AS p
    LEFT JOIN public.player_settings AS ps ON ps.user_id = p.user_id
    WHERE p.user_id = ANY(COALESCE(p_user_ids, ARRAY[]::uuid[]))
      AND p.role::text IN ('owner', 'admin')
      AND COALESCE(ps.show_role_badge, true) = true;
$$;

REVOKE ALL ON FUNCTION public.get_public_role_badges(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_role_badges(uuid[]) TO anon, authenticated;
