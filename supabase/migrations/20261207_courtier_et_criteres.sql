-- Modèle apporteur d'affaires (7 déc. 2026) et fichier d'acheteurs.
-- Tout est ajouté : aucune table ni fonction existante n'est modifiée.

-- 1. Ce que cherche un repreneur qui répond « pas celle-ci » depuis sa page.
create table if not exists public.criteres_acheteurs (
  id bigint generated always as identity primary key,
  presentation_id uuid references public.presentations(id) on delete set null,
  repreneur_siren text,
  repreneur_nom text,
  metiers text not null,
  zones text,
  taille text,
  note text,
  cree_le timestamptz not null default now()
);
alter table public.criteres_acheteurs enable row level security;

-- Appelée depuis la page du repreneur (jeton de son lien). Trois fiches au plus par repreneur, pour éviter l'abus.
create or replace function public.noter_criteres_acheteur(p_jeton uuid, p_metiers text, p_zones text, p_taille text, p_note text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_p public.presentations%rowtype;
begin
  if length(btrim(coalesce(p_metiers, ''))) < 3 then return false; end if;
  select * into v_p from public.presentations p where p.jeton_accord = p_jeton and not p.exclu;
  if v_p.id is null then return false; end if;
  if (select count(*) from public.criteres_acheteurs c where c.presentation_id = v_p.id) >= 3 then return false; end if;
  insert into public.criteres_acheteurs(presentation_id, repreneur_siren, repreneur_nom, metiers, zones, taille, note)
    values (v_p.id, v_p.repreneur_siren, v_p.repreneur_nom, left(btrim(p_metiers), 300), nullif(left(btrim(coalesce(p_zones, '')), 200), ''),
            nullif(left(btrim(coalesce(p_taille, '')), 120), ''), nullif(left(btrim(coalesce(p_note, '')), 1000), ''));
  return true;
end $$;

create or replace function public.lire_criteres_acheteurs(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'siren', c.repreneur_siren, 'nom', c.repreneur_nom, 'metiers', c.metiers, 'zones', c.zones, 'taille', c.taille,
      'note', c.note, 'cree_le', c.cree_le) order by c.id desc) from public.criteres_acheteurs c), '[]'::jsonb) else null end;
$$;

-- 2. Passage de main à un courtier qui conclut la vente. Rien n'est transmis sans l'accord écrit du dirigeant, daté.
create table if not exists public.transmissions_courtier (
  id bigint generated always as identity primary key,
  dossier_id uuid not null references public.dossiers(id) on delete cascade,
  courtier text not null,
  courriel text,
  part numeric check (part is null or (part >= 0 and part <= 100)),   -- part de la commission du courtier reversée à Shlomo, en %
  accord_vendeur_le date not null,
  transmis_le timestamptz not null default now(),
  statut text not null default 'transmis' check (statut in ('transmis','accepte','refuse','conclu','abandonne')),
  statut_le timestamptz not null default now(),
  note text
);
alter table public.transmissions_courtier enable row level security;
create index if not exists transmissions_courtier_dossier on public.transmissions_courtier(dossier_id);

create or replace function public.transmettre_courtier(p_code text, p_dossier uuid, p_courtier text, p_courriel text, p_part numeric, p_accord_vendeur date, p_note text)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_id bigint;
begin
  if not public.code_pilotage_bon(p_code) then return null; end if;
  if length(btrim(coalesce(p_courtier, ''))) < 2 or p_accord_vendeur is null or p_accord_vendeur > current_date then return null; end if;
  if not exists (select 1 from public.dossiers d where d.id = p_dossier) then return null; end if;
  if p_courriel is not null and btrim(p_courriel) <> '' and p_courriel !~ '^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$' then return null; end if;
  insert into public.transmissions_courtier(dossier_id, courtier, courriel, part, accord_vendeur_le, note)
    values (p_dossier, left(btrim(p_courtier), 160), nullif(lower(btrim(coalesce(p_courriel, ''))), ''),
            case when p_part between 0 and 100 then p_part end, p_accord_vendeur, nullif(left(btrim(coalesce(p_note, '')), 1000), ''))
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.changer_statut_transmission(p_code text, p_id bigint, p_statut text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_n int;
begin
  if not public.code_pilotage_bon(p_code) or p_statut not in ('transmis','accepte','refuse','conclu','abandonne') then return false; end if;
  update public.transmissions_courtier t set statut = p_statut, statut_le = now() where t.id = p_id;
  get diagnostics v_n = row_count;
  return v_n = 1;
end $$;

create or replace function public.lire_transmissions(p_code text, p_dossier uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'courtier', t.courtier, 'courriel', t.courriel, 'part', t.part, 'accord_vendeur_le', t.accord_vendeur_le,
      'transmis_le', t.transmis_le, 'statut', t.statut, 'statut_le', t.statut_le, 'note', t.note) order by t.id desc)
    from public.transmissions_courtier t where p_dossier is null or t.dossier_id = p_dossier), '[]'::jsonb) else null end;
$$;

-- Seul le serveur (clé secrète) appelle ces fonctions, comme toutes les autres depuis le verrouillage du 7 déc.
revoke execute on function public.noter_criteres_acheteur(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.lire_criteres_acheteurs(text) from public, anon, authenticated;
revoke execute on function public.transmettre_courtier(text, uuid, text, text, numeric, date, text) from public, anon, authenticated;
revoke execute on function public.changer_statut_transmission(text, bigint, text) from public, anon, authenticated;
revoke execute on function public.lire_transmissions(text, uuid) from public, anon, authenticated;
grant execute on function public.noter_criteres_acheteur(uuid, text, text, text, text) to service_role;
grant execute on function public.lire_criteres_acheteurs(text) to service_role;
grant execute on function public.transmettre_courtier(text, uuid, text, text, numeric, date, text) to service_role;
grant execute on function public.changer_statut_transmission(text, bigint, text) to service_role;
grant execute on function public.lire_transmissions(text, uuid) to service_role;
