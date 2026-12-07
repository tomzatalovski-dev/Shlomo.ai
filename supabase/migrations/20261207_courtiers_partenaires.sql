-- Page publique /brokers (7 déc. 2026) : un courtier britannique demande à recevoir des dossiers de Shlomo.
-- Tout est ajouté : aucune table ni fonction existante n'est modifiée. À appliquer seulement avec l'accord d'Auriane.

create table if not exists public.courtiers_interesses (
  id bigint generated always as identity primary key,
  cabinet text not null,
  nom text not null,
  courriel text not null,
  telephone text,
  zones text,
  dossiers text,
  note text,
  cree_le timestamptz not null default now()
);
alter table public.courtiers_interesses enable row level security;

-- Appelée par le serveur depuis le formulaire de /brokers. Trois demandes au plus par adresse et par jour, pour éviter l'abus.
create or replace function public.noter_courtier(p_cabinet text, p_nom text, p_courriel text, p_telephone text, p_zones text, p_dossiers text, p_note text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_courriel text := lower(btrim(coalesce(p_courriel, '')));
begin
  if length(btrim(coalesce(p_cabinet, ''))) < 2 or length(btrim(coalesce(p_nom, ''))) < 2 then return false; end if;
  if v_courriel !~ '^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$' then return false; end if;
  if (select count(*) from public.courtiers_interesses c where c.courriel = v_courriel and c.cree_le > now() - interval '1 day') >= 3 then return false; end if;
  insert into public.courtiers_interesses(cabinet, nom, courriel, telephone, zones, dossiers, note)
    values (left(btrim(p_cabinet), 160), left(btrim(p_nom), 120), left(v_courriel, 250),
            nullif(left(btrim(coalesce(p_telephone, '')), 40), ''), nullif(left(btrim(coalesce(p_zones, '')), 300), ''),
            nullif(left(btrim(coalesce(p_dossiers, '')), 300), ''), nullif(left(btrim(coalesce(p_note, '')), 1000), ''));
  return true;
end $$;

create or replace function public.lire_courtiers(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'cabinet', c.cabinet, 'nom', c.nom, 'courriel', c.courriel, 'telephone', c.telephone, 'zones', c.zones,
      'dossiers', c.dossiers, 'note', c.note, 'cree_le', c.cree_le) order by c.id desc) from public.courtiers_interesses c), '[]'::jsonb) else null end;
$$;

-- Seul le serveur (clé secrète) appelle ces fonctions, comme toutes les autres depuis le verrouillage du 7 déc.
revoke execute on function public.noter_courtier(text, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.lire_courtiers(text) from public, anon, authenticated;
grant execute on function public.noter_courtier(text, text, text, text, text, text, text) to service_role;
grant execute on function public.lire_courtiers(text) to service_role;
