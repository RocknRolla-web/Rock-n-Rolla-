-- Rock'n'Rolla: публичный агрегированный счётчик принятых команд по играм.
-- Выполнить один раз в Supabase -> SQL Editor -> New query.
-- Публично доступны только event_id и число уникальных команд.
-- Данные заявок, контакты, капитаны и составы команд не раскрываются.

create or replace view public.public_event_registration_counts as
select
    event_id,
    count(distinct clan_id)::integer as confirmed_teams
from public.event_registrations
where status = 'confirmed'
group by event_id;

grant select on public.public_event_registration_counts to anon, authenticated;
