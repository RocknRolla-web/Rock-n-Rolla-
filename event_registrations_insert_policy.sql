-- Rock'n'Rolla: разрешить капитану отправлять заявку своей команды на игру.
-- Выполнить один раз в Supabase -> SQL Editor -> New query.
-- Эта политика НЕ разрешает отправлять заявки от имени чужих команд.

create policy "Clan captains can submit event registrations"
on public.event_registrations
for insert
to authenticated
with check (
    captain_id = (select auth.uid())
    and exists (
        select 1
        from public.clans as c
        where c.id = event_registrations.clan_id
          and c.captain_id = (select auth.uid())
    )
);
