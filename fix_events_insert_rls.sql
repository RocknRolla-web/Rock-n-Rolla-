-- Rock'n'Rolla: allow authorized staff to create events.
-- Run this once in Supabase -> SQL Editor -> New query.
-- The policy grants INSERT only to accounts with profiles.role:
-- owner, admin, or editor. It does NOT make the events table public.

CREATE OR REPLACE FUNCTION public.rnr_can_manage_events()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.user_id = auth.uid()
          AND p.role::text IN ('owner', 'admin', 'editor')
    );
$$;

REVOKE ALL ON FUNCTION public.rnr_can_manage_events() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rnr_can_manage_events() TO authenticated;

DROP POLICY IF EXISTS "RNR staff can insert events" ON public.events;

CREATE POLICY "RNR staff can insert events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (public.rnr_can_manage_events());
