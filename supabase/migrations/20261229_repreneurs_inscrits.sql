-- Page publique /buy (préparée le 9 déc. 2026, reprise le 29 déc. avec le financement) : un repreneur (particulier, search fund, société, family office) s'inscrit pour recevoir
-- des dossiers de sociétés à vendre. Seulement des rachats de contrôle (50 % ou plus) : un investisseur minoritaire n'est pas
-- accepté, faute d'autorisation FCA. Consentement explicite à être contacté, daté et gardé avec le texte accepté.
-- Tout est ajouté : aucune table ni fonction existante n'est modifiée. À appliquer seulement avec l'accord d'Auriane.

create table if not exists public.repreneurs_inscrits (
  id bigint generated always as identity primary key,
  nom text not null,
  courriel text not null,
  telephone text,
  genre text not null check (genre in ('particulier', 'search_fund', 'societe', 'family_office')),
  societe text,
  secteurs text[] not null default '{}',
  regions text[] not null default '{}',
  budget text check (budget in ('moins_250k', '250k_1m', '1m_5m', 'plus_5m')),
  financement text[] not null default '{}',
  experience text,
  majoritaire boolean not null check (majoritaire),
  consentement_le timestamptz not null default now(),
  consentement_texte text not null,
  cree_le timestamptz not null default now()
);
alter table public.repreneurs_inscrits enable row level security;

-- Appelée par le serveur depuis le formulaire de /buy. Refuse sans contrôle ni consentement ; trois inscriptions au plus par adresse et par jour.
create or replace function public.inscrire_repreneur(
  p_nom text, p_courriel text, p_telephone text, p_genre text, p_societe text, p_secteurs text[], p_regions text[],
  p_budget text, p_financement text[], p_experience text, p_majoritaire boolean, p_consentement boolean, p_consentement_texte text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_courriel text := lower(btrim(coalesce(p_courriel, '')));
begin
  if coalesce(p_majoritaire, false) is not true or coalesce(p_consentement, false) is not true then return false; end if;
  if length(btrim(coalesce(p_nom, ''))) < 2 or length(btrim(coalesce(p_consentement_texte, ''))) < 20 then return false; end if;
  if v_courriel !~ '^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$' then return false; end if;
  if p_genre not in ('particulier', 'search_fund', 'societe', 'family_office') then return false; end if;
  if p_budget is not null and p_budget not in ('moins_250k', '250k_1m', '1m_5m', 'plus_5m') then return false; end if;
  if (select count(*) from public.repreneurs_inscrits r where r.courriel = v_courriel and r.cree_le > now() - interval '1 day') >= 3 then return false; end if;
  insert into public.repreneurs_inscrits(nom, courriel, telephone, genre, societe, secteurs, regions, budget, financement, experience, majoritaire, consentement_texte)
    values (left(btrim(p_nom), 120), left(v_courriel, 250), nullif(left(btrim(coalesce(p_telephone, '')), 40), ''), p_genre,
            nullif(left(btrim(coalesce(p_societe, '')), 160), ''),
            (select coalesce(array_agg(left(t.s, 40)), '{}') from (select s from unnest(coalesce(p_secteurs, '{}')) s limit 20) t),
            (select coalesce(array_agg(left(t.s, 40)), '{}') from (select s from unnest(coalesce(p_regions, '{}')) s limit 20) t),
            p_budget, (select coalesce(array_agg(left(t.s, 40)), '{}') from (select s from unnest(coalesce(p_financement, '{}')) s limit 10) t),
            nullif(left(btrim(coalesce(p_experience, '')), 1000), ''), true, left(btrim(p_consentement_texte), 600));
  return true;
end $$;

-- Lecture au poste (code de pilotage).
create or replace function public.lire_repreneurs_inscrits(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'nom', r.nom, 'courriel', r.courriel, 'telephone', r.telephone, 'genre', r.genre, 'societe', r.societe,
      'secteurs', to_jsonb(r.secteurs), 'regions', to_jsonb(r.regions), 'budget', r.budget, 'financement', to_jsonb(r.financement), 'experience', r.experience,
      'consentement_le', r.consentement_le, 'cree_le', r.cree_le) order by r.id desc)
    from public.repreneurs_inscrits r), '[]'::jsonb) else null end;
$$;

-- Retrait à la demande (droit d'opposition et d'effacement) : l'inscription est effacée.
create or replace function public.retirer_repreneur_inscrit(p_code text, p_id bigint)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.code_pilotage_bon(p_code) then return false; end if;
  delete from public.repreneurs_inscrits where id = p_id;
  return found;
end $$;

revoke execute on function public.inscrire_repreneur(text, text, text, text, text, text[], text[], text, text[], text, boolean, boolean, text) from public, anon, authenticated;
revoke execute on function public.lire_repreneurs_inscrits(text) from public, anon, authenticated;
revoke execute on function public.retirer_repreneur_inscrit(text, bigint) from public, anon, authenticated;
grant execute on function public.inscrire_repreneur(text, text, text, text, text, text[], text[], text, text[], text, boolean, boolean, text) to service_role;
grant execute on function public.lire_repreneurs_inscrits(text) to service_role;
grant execute on function public.retirer_repreneur_inscrit(text, bigint) to service_role;
