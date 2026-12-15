-- Passages des robots de Google, Bing et des IA de recherche sur les pages publiques (15 déc. 2026).
-- Aucune donnée personnelle : le nom du robot, la page, l'heure. Lu par les agents SEO et IA (en SQL) et par lire_passages_robots.
create table if not exists public.passages_robots (
  id bigserial primary key,
  le timestamptz not null default now(),
  robot text not null check (length(robot) <= 60),
  chemin text not null check (length(chemin) <= 40)
);
create index if not exists passages_robots_le on public.passages_robots (le);
alter table public.passages_robots enable row level security;
revoke all on public.passages_robots from anon, authenticated;
revoke all on sequence public.passages_robots_id_seq from anon, authenticated;

create or replace function public.noter_passage_robot(p_robot text, p_chemin text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.passages_robots where le > now() - interval '1 day') >= 5000 then return false; end if;
  insert into public.passages_robots(robot, chemin) values (p_robot, p_chemin);
  return true;
exception when check_violation then return false;
end $$;

create or replace function public.lire_passages_robots(p_code text, p_jours integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare n int := least(greatest(coalesce(p_jours, 30), 1), 365);
begin
  if not exists (select 1 from public.reglages r where r.cle = 'code_pilotage' and r.valeur = p_code) then return null; end if;
  return (
    select coalesce(jsonb_agg(t order by t.dernier desc), '[]'::jsonb) from (
      select robot, count(*) passages, count(distinct chemin) pages, max(le) dernier
      from public.passages_robots where le > now() - make_interval(days => n) group by robot
    ) t
  );
end $$;

revoke execute on function public.noter_passage_robot(text, text) from public, anon, authenticated;
revoke execute on function public.lire_passages_robots(text, integer) from public, anon, authenticated;
grant execute on function public.noter_passage_robot(text, text) to service_role;
grant execute on function public.lire_passages_robots(text, integer) to service_role;
