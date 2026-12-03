-- Rock'n'Rolla: выдача достижений за призовые места клана.
-- Выполнить ОДИН РАЗ в Supabase -> SQL Editor -> New query.

CREATE OR REPLACE FUNCTION public.award_clan_place_achievements(p_event_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_inserted integer := 0;
BEGIN
    -- Выдавать награды могут только администраторы сайта.
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.role::text IN ('owner', 'admin', 'editor')
    ) THEN
        RAISE EXCEPTION 'Недостаточно прав для выдачи достижений';
    END IF;

    -- Учитываем состав клана именно на дату мероприятия:
    -- игрок вступил не позже мероприятия и не покинул клан до этой даты.
    WITH awards AS (
        SELECT DISTINCT
            cm.user_id,
            CASE cr.place
                WHEN 1 THEN 'first_place'
                WHEN 2 THEN 'second_place'
                WHEN 3 THEN 'third_place'
            END AS achievement_id
        FROM public.clan_results cr
        JOIN public.events e ON e.id = cr.event_id
        JOIN public.clan_members cm ON cm.clan_id = cr.clan_id
        WHERE cr.event_id = p_event_id
          AND cr.place IN (1, 2, 3)
          AND cm.joined_at <= e.event_date
          AND (cm.left_at IS NULL OR cm.left_at >= e.event_date)
    )
    INSERT INTO public.player_achievements (user_id, achievement_id, unlocked_at)
    SELECT a.user_id, a.achievement_id, now()
    FROM awards a
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.player_achievements pa
        WHERE pa.user_id = a.user_id
          AND pa.achievement_id = a.achievement_id
    );

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.award_clan_place_achievements(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_clan_place_achievements(uuid) TO authenticated;
