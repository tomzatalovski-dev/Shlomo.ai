-- Dossier courtier (modèle apporteur d'affaires, 9 déc. 2026).
-- Tout est ajouté : aucune table ni fonction existante n'est modifiée.

-- 1. Les réponses du dirigeant au questionnaire « préparer votre dossier » (raison, calendrier, chiffres, salariés, locaux, pièces).
create table if not exists public.preparations_dossier (
  dossier_id uuid primary key references public.dossiers(id) on delete cascade,
  reponses jsonb not null,
  mis_a_jour_le timestamptz not null default now()
);
alter table public.preparations_dossier enable row level security;

-- 2. Le courtier que Shlomo propose, et la réponse écrite du dirigeant. Rien ne part chez un courtier sans « autorise_le ».
create table if not exists public.autorisations_courtier (
  id bigint generated always as identity primary key,
  dossier_id uuid not null references public.dossiers(id) on delete cascade,
  courtier text not null,
  propose_le timestamptz not null default now(),
  signataire text,
  autorise_le timestamptz,
  refuse_le timestamptz
);
alter table public.autorisations_courtier enable row level security;
create index if not exists autorisations_courtier_dossier on public.autorisations_courtier(dossier_id);

create or replace function public.enregistrer_preparation(p_jeton uuid, p_reponses jsonb)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_premiere boolean;
begin
  if p_reponses is null or jsonb_typeof(p_reponses) <> 'object' or length(p_reponses::text) > 20000 then return false; end if;
  select d.id into v_id from public.dossiers d where d.jeton = p_jeton;
  if v_id is null or not exists (select 1 from public.mandats m where m.dossier_id = v_id) then return false; end if;
  v_premiere := not exists (select 1 from public.preparations_dossier x where x.dossier_id = v_id);
  insert into public.preparations_dossier(dossier_id, reponses, mis_a_jour_le) values (v_id, p_reponses, now())
    on conflict (dossier_id) do update set reponses = excluded.reponses, mis_a_jour_le = now();
  if v_premiere then
    insert into public.evenements(dossier_id, texte) values (v_id, 'Vous avez commencé à préparer votre dossier');
    insert into public.actes(dossier_id, acteur, acte, detail) values (v_id, 'vendeur', 'preparation_commencee', '{}'::jsonb);
  end if;
  return true;
end $$;

-- Proposé depuis le poste (code de pilotage). Cinq propositions ouvertes au plus par dossier.
create or replace function public.proposer_courtier(p_code text, p_dossier uuid, p_courtier text)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_id bigint;
begin
  if not public.code_pilotage_bon(p_code) or length(btrim(coalesce(p_courtier, ''))) < 2 then return null; end if;
  if not exists (select 1 from public.dossiers d where d.id = p_dossier) then return null; end if;
  if (select count(*) from public.autorisations_courtier a where a.dossier_id = p_dossier and a.autorise_le is null and a.refuse_le is null) >= 5 then return null; end if;
  insert into public.autorisations_courtier(dossier_id, courtier) values (p_dossier, left(btrim(p_courtier), 160)) returning id into v_id;
  insert into public.evenements(dossier_id, texte) values (p_dossier, 'Shlomo vous propose de confier la conclusion à ' || left(btrim(p_courtier), 160));
  return v_id;
end $$;

-- Le dirigeant autorise ou refuse, en tapant son nom : il doit être celui qui a signé le mandat.
create or replace function public.repondre_courtier(p_jeton uuid, p_id bigint, p_signataire text, p_accord boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_signataire text; v_courtier text;
begin
  select d.id into v_id from public.dossiers d where d.jeton = p_jeton;
  if v_id is null then return false; end if;
  select m.signataire into v_signataire from public.mandats m where m.dossier_id = v_id order by m.signe_le desc limit 1;
  if v_signataire is null or lower(regexp_replace(btrim(coalesce(p_signataire, '')), '\s+', ' ', 'g')) <> lower(regexp_replace(btrim(v_signataire), '\s+', ' ', 'g')) then return false; end if;
  update public.autorisations_courtier a
     set signataire = left(btrim(p_signataire), 160),
         autorise_le = case when p_accord then now() end,
         refuse_le = case when p_accord then null else now() end
   where a.id = p_id and a.dossier_id = v_id and a.autorise_le is null and a.refuse_le is null
   returning a.courtier into v_courtier;
  if v_courtier is null then return false; end if;
  insert into public.evenements(dossier_id, texte) values (v_id,
    case when p_accord then 'Vous avez autorisé la remise de votre dossier à ' || v_courtier else 'Vous avez refusé la remise de votre dossier à ' || v_courtier end);
  insert into public.actes(dossier_id, acteur, acte, detail) values (v_id, 'vendeur', case when p_accord then 'courtier_autorise' else 'courtier_refuse' end,
    jsonb_build_object('courtier', v_courtier, 'signataire', btrim(p_signataire)));
  return true;
end $$;

create or replace function public.lire_preparation_dossier(p_dossier uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'reponses', (select x.reponses from public.preparations_dossier x where x.dossier_id = p_dossier),
    'mis_a_jour_le', (select x.mis_a_jour_le from public.preparations_dossier x where x.dossier_id = p_dossier),
    'autorisations', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'courtier', a.courtier, 'propose_le', a.propose_le, 'signataire', a.signataire,
        'autorise_le', a.autorise_le, 'refuse_le', a.refuse_le) order by a.id desc) from public.autorisations_courtier a where a.dossier_id = p_dossier), '[]'::jsonb));
$$;

create or replace function public.lire_preparation(p_jeton uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select public.lire_preparation_dossier(d.id) from public.dossiers d where d.jeton = p_jeton;
$$;

create or replace function public.lire_preparation_poste(p_code text, p_dossier uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then public.lire_preparation_dossier(p_dossier) else null end;
$$;

-- Seul le serveur (clé secrète) appelle ces fonctions, comme toutes les autres depuis le verrouillage du 7 déc.
revoke execute on function public.enregistrer_preparation(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.proposer_courtier(text, uuid, text) from public, anon, authenticated;
revoke execute on function public.repondre_courtier(uuid, bigint, text, boolean) from public, anon, authenticated;
revoke execute on function public.lire_preparation_dossier(uuid) from public, anon, authenticated;
revoke execute on function public.lire_preparation(uuid) from public, anon, authenticated;
revoke execute on function public.lire_preparation_poste(text, uuid) from public, anon, authenticated;
grant execute on function public.enregistrer_preparation(uuid, jsonb) to service_role;
grant execute on function public.proposer_courtier(text, uuid, text) to service_role;
grant execute on function public.repondre_courtier(uuid, bigint, text, boolean) to service_role;
grant execute on function public.lire_preparation(uuid) to service_role;
grant execute on function public.lire_preparation_poste(text, uuid) to service_role;
