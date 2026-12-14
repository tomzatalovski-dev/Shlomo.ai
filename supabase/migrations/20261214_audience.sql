-- Compteur de visites du site, sans cookie (14 déc. 2026).
-- Une ligne par page publique affichée. Aucune adresse IP : seulement une empreinte du jour, non réversible,
-- qui change chaque jour. Lisible uniquement par lire_audience, avec le code de pilotage.
create table if not exists public.visites (
  id bigserial primary key,
  le timestamptz not null default now(),
  chemin text not null check (length(chemin) <= 40),
  source text not null default 'direct' check (length(source) <= 60),
  pays text check (length(pays) <= 2),
  ville text check (length(ville) <= 60),
  appareil text not null check (appareil in ('téléphone', 'tablette', 'ordinateur')),
  visiteur text not null check (visiteur ~ '^[0-9a-f]{16}$')
);
create index if not exists visites_le on public.visites (le);
alter table public.visites enable row level security;
revoke all on public.visites from anon, authenticated;
revoke all on sequence public.visites_id_seq from anon, authenticated;

create or replace function public.enregistrer_visite(p_chemin text, p_source text, p_pays text, p_ville text, p_appareil text, p_visiteur text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.visites where le > now() - interval '1 day') >= 20000 then return false; end if;
  -- Une même personne qui recharge la même page dans la minute ne compte qu'une fois.
  if exists (select 1 from public.visites where visiteur = p_visiteur and chemin = p_chemin and le > now() - interval '1 minute') then return false; end if;
  insert into public.visites(chemin, source, pays, ville, appareil, visiteur)
  values (p_chemin, coalesce(nullif(p_source, ''), 'direct'), nullif(upper(p_pays), ''), nullif(p_ville, ''), p_appareil, p_visiteur);
  return true;
exception when check_violation then return false;
end $$;

create or replace function public.lire_audience(p_code text, p_jours integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  n int := least(greatest(coalesce(p_jours, 30), 1), 365);
  debut date := (now() at time zone 'Europe/Brussels')::date - (n - 1);
  aujourd date := (now() at time zone 'Europe/Brussels')::date;
begin
  if not exists (select 1 from public.reglages r where r.cle = 'code_pilotage' and r.valeur = p_code) then return null; end if;
  return (
    with v as (
      select *, (le at time zone 'Europe/Brussels')::date as jour,
             -- Visiteur d'un jour : l'empreinte change chaque jour, la clé tient compte du jour.
             (le at time zone 'Europe/Brussels')::date::text || visiteur as qui
      from public.visites where (le at time zone 'Europe/Brussels')::date >= debut
    )
    select jsonb_build_object(
      'jours', (select coalesce(jsonb_agg(jsonb_build_object('jour', d::date, 'visiteurs', coalesce(x.visiteurs, 0), 'pages', coalesce(x.pages, 0)) order by d), '[]'::jsonb)
                from generate_series(debut, aujourd, interval '1 day') d
                left join (select jour, count(distinct qui) visiteurs, count(*) pages from v group by jour) x on x.jour = d::date),
      'pages', (select coalesce(jsonb_agg(t order by t.vues desc), '[]'::jsonb) from (select chemin, count(*) vues, count(distinct qui) visiteurs from v group by chemin) t),
      'sources', (select coalesce(jsonb_agg(t order by t.visiteurs desc), '[]'::jsonb) from (select source, count(distinct qui) visiteurs from v where source <> 'interne' group by source) t),
      'pays', (select coalesce(jsonb_agg(t order by t.visiteurs desc), '[]'::jsonb) from (select coalesce(pays, '?') pays, count(distinct qui) visiteurs from v group by 1) t),
      'appareils', (select coalesce(jsonb_agg(t order by t.visiteurs desc), '[]'::jsonb) from (select appareil, count(distinct qui) visiteurs from v group by 1) t),
      'courtiers', (select coalesce(jsonb_agg(t order by t.le desc), '[]'::jsonb) from (
          select min(b.le) le, max(b.ville) ville, max(b.pays) pays, coalesce(max(b.source) filter (where b.source <> 'interne'), 'direct') source, max(b.appareil) appareil,
                 (select count(*) from v w where w.qui = b.qui) pages
          from v b where b.chemin = '/brokers' group by b.qui order by min(b.le) desc limit 50) t),
      'total', jsonb_build_object(
          'visiteurs', (select count(distinct qui) from v), 'pages', (select count(*) from v),
          'aujourdhui', (select count(distinct qui) from v where jour = aujourd),
          'sept', (select count(distinct qui) from v where jour > aujourd - 7))
    )
  );
end $$;

revoke execute on function public.enregistrer_visite(text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.lire_audience(text, integer) from public, anon, authenticated;
grant execute on function public.enregistrer_visite(text, text, text, text, text, text) to service_role;
grant execute on function public.lire_audience(text, integer) to service_role;
