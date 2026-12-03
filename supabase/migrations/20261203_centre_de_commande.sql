-- Centre de commande des leads : réponses captées automatiquement, vendeurs suivis, vue d'ensemble.
-- Tout est ajouté : aucune table ni fonction existante n'est modifiée.

-- 1. Les courriels reçus, tels qu'ils arrivent, avec ce qu'ils ont fait au lead.
create table if not exists public.reponses_recues (
  id bigint generated always as identity primary key,
  courriel_id text not null unique,            -- identifiant du service de réception : un même courriel n'est jamais traité deux fois
  recu_le timestamptz not null default now(),
  de text not null,
  sujet text,
  texte text not null,
  presentation_id uuid references public.presentations(id) on delete set null,
  vendeur text,                                -- numéro de société d'un vendeur suivi
  classement text not null check (classement in ('positive','question','neutre','refus','stop','absence','a_verifier')),
  resume text,
  statut_avant text,
  statut_apres text,
  trie boolean not null default false          -- vrai quand une personne a rattaché ou écarté une réponse orpheline
);
alter table public.reponses_recues enable row level security;
create index if not exists reponses_recues_presentation on public.reponses_recues(presentation_id);

-- 2. Les vendeurs que Shlomo a repérés et approche, jusqu'au mandat.
create table if not exists public.vendeurs_suivis (
  numero text primary key check (numero ~ '^([0-9]{8}|[A-Z]{2}[0-9]{6})$'),
  nom text not null,
  statut text not null default 'repere' check (statut in ('repere','lettre_envoyee','a_repondu','interesse','mandat_signe','pas_vendeur')),
  statut_le timestamptz not null default now(),
  courriel text,
  note text,
  cree_le timestamptz not null default now()
);
alter table public.vendeurs_suivis enable row level security;

-- Le code de pilotage, lu par les fonctions du serveur pour réutiliser les lectures existantes sans les modifier.
create or replace function public.code_pilotage_interne() returns text language sql stable security definer set search_path to '' as $$
  select r.valeur from public.reglages r where r.cle = 'code_pilotage';
$$;
revoke all on function public.code_pilotage_interne() from public, anon, authenticated;

-- 3. Un courriel reçu. Appelée par le serveur (clé du serveur) après avoir lu et classé le message.
-- Rattache le message à un repreneur (par le code de son adresse de réponse, sinon par l'adresse de l'expéditeur) ou à un vendeur suivi,
-- l'ajoute à la conversation et fait avancer l'étape. Rien ne recule jamais, et une signature d'accord protège la ligne d'un refus.
create or replace function public.recevoir_courriel(p_cle text, p_courriel_id text, p_de text, p_sujet text, p_texte text, p_code_court text, p_classement text, p_resume text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_p public.presentations%rowtype; v_v public.vendeurs_suivis%rowtype; v_d public.dossiers%rowtype;
  v_de text := lower(btrim(coalesce(p_de, ''))); v_apres text; v_id bigint; v_accord boolean;
  v_classement text := p_classement;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  if v_classement not in ('positive','question','neutre','refus','stop','absence','a_verifier') then v_classement := 'a_verifier'; end if;
  if exists (select 1 from public.reponses_recues r where r.courriel_id = p_courriel_id) then
    return jsonb_build_object('deja', true);
  end if;

  if p_code_court ~ '^[0-9a-f]{12}$' then
    select * into v_p from public.presentations p where p.code_court = p_code_court and not p.exclu;
  end if;
  if v_p.id is null and v_de <> '' then
    -- Par l'adresse : seulement si elle désigne un seul repreneur, pour ne jamais rattacher au hasard.
    if (select count(*) from public.presentations p where lower(p.courriel) = v_de and not p.exclu) = 1 then
      select * into v_p from public.presentations p where lower(p.courriel) = v_de and not p.exclu;
    end if;
  end if;
  if v_p.id is null and v_de <> '' then
    select * into v_v from public.vendeurs_suivis v where lower(v.courriel) = v_de;
  end if;

  if v_p.id is not null then
    select * into v_d from public.dossiers d where d.id = v_p.dossier_id;
    v_accord := exists (select 1 from public.accords a where a.presentation_id = v_p.id);
    v_apres := v_p.statut;
    if v_classement = 'stop' then
      insert into public.oppositions(siren, nom) values (v_p.repreneur_siren, v_p.repreneur_nom) on conflict (siren) do nothing;
      update public.presentations p set canal = 'refus_demarchage',
        statut = case when p.statut in ('identifie','contacte','relance','a_repondu','interesse') then 'sans_suite' else p.statut end, statut_le = now()
      where p.repreneur_siren = v_p.repreneur_siren and not exists (select 1 from public.accords a where a.presentation_id = p.id);
      v_apres := case when not v_accord and v_p.statut in ('identifie','contacte','relance','a_repondu','interesse') then 'sans_suite' else v_p.statut end;
    elsif v_classement = 'refus' and not v_accord and v_p.statut in ('identifie','contacte','relance','a_repondu','interesse') then
      v_apres := 'sans_suite';
    elsif v_classement = 'positive' and v_p.statut in ('identifie','contacte','relance','a_repondu') then
      v_apres := 'interesse';
    elsif v_classement in ('question','neutre','a_verifier') and v_p.statut in ('identifie','contacte','relance') then
      v_apres := 'a_repondu';
    end if;
    if v_classement <> 'absence' then
      insert into public.echanges(presentation_id, de, texte, etat) values (v_p.id, 'repreneur', left(btrim(p_texte), 6000), 'recu');
    end if;
    if v_apres <> v_p.statut and v_classement <> 'stop' then
      update public.presentations set statut = v_apres, statut_le = now() where id = v_p.id;
    end if;
    if v_apres <> v_p.statut then
      insert into public.evenements(dossier_id, presentation_id, texte) values (v_p.dossier_id, v_p.id,
        v_p.repreneur_nom || case v_apres when 'interesse' then ' a répondu et se dit intéressé' when 'sans_suite' then ' a répondu : pas intéressé' else ' a répondu' end);
    end if;
    insert into public.reponses_recues(courriel_id, de, sujet, texte, presentation_id, classement, resume, statut_avant, statut_apres)
    values (left(p_courriel_id, 200), left(v_de, 250), left(p_sujet, 300), left(btrim(p_texte), 6000), v_p.id, v_classement, left(p_resume, 300), v_p.statut, v_apres)
    returning id into v_id;
    return jsonb_build_object('id', v_id, 'genre', 'repreneur', 'dossier', v_p.dossier_id, 'siren', v_p.repreneur_siren, 'nom', v_p.repreneur_nom,
      'jeton_accord', v_p.jeton_accord, 'essai', v_d.essai, 'avant', v_p.statut, 'apres', v_apres);
  end if;

  if v_v.numero is not null then
    v_apres := v_v.statut;
    if v_classement in ('refus','stop') and v_v.statut in ('repere','lettre_envoyee','a_repondu','interesse') then v_apres := 'pas_vendeur';
    elsif v_classement = 'positive' and v_v.statut in ('repere','lettre_envoyee','a_repondu') then v_apres := 'interesse';
    elsif v_classement in ('question','neutre','a_verifier') and v_v.statut in ('repere','lettre_envoyee') then v_apres := 'a_repondu';
    end if;
    if v_apres <> v_v.statut then update public.vendeurs_suivis set statut = v_apres, statut_le = now() where numero = v_v.numero; end if;
    insert into public.reponses_recues(courriel_id, de, sujet, texte, vendeur, classement, resume, statut_avant, statut_apres)
    values (left(p_courriel_id, 200), left(v_de, 250), left(p_sujet, 300), left(btrim(p_texte), 6000), v_v.numero, v_classement, left(p_resume, 300), v_v.statut, v_apres)
    returning id into v_id;
    return jsonb_build_object('id', v_id, 'genre', 'vendeur', 'numero', v_v.numero, 'nom', v_v.nom, 'avant', v_v.statut, 'apres', v_apres);
  end if;

  -- Personne ne correspond : la réponse attend qu'une personne la rattache.
  insert into public.reponses_recues(courriel_id, de, sujet, texte, classement, resume)
  values (left(p_courriel_id, 200), left(v_de, 250), left(p_sujet, 300), left(btrim(p_texte), 6000), v_classement, left(p_resume, 300))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'genre', 'inconnu');
end $$;

-- 4. Lectures et écritures du serveur réutilisant les fonctions existantes du poste, sans les modifier.
create or replace function public.lire_dossier_serveur(p_cle text, p_dossier uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) then public.lire_poste_dossier(public.code_pilotage_interne(), p_dossier) else null end;
$$;
create or replace function public.proposer_reponse_serveur(p_cle text, p_dossier uuid, p_siren text, p_texte text, p_situation text, p_lecture text, p_version text, p_fautes jsonb, p_repli boolean)
returns bigint language plpgsql security definer set search_path to '' as $$
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  return public.proposer_reponse(public.code_pilotage_interne(), p_dossier, p_siren, p_texte, p_situation, p_lecture, p_version, p_fautes, p_repli);
end $$;

-- 5. La vue d'ensemble du centre de commande (code de pilotage).
create or replace function public.lire_centre(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then jsonb_build_object(
    'repreneurs', coalesce((select jsonb_agg(jsonb_build_object(
        'dossier', d.id, 'dossier_nom', d.nom, 'essai', d.essai, 'qualite', d.qualite,
        'siren', p.repreneur_siren, 'nom', p.repreneur_nom, 'rang', p.rang, 'ville', p.ville, 'decideur', p.decideur,
        'statut', p.statut, 'statut_le', p.statut_le, 'canal', p.canal, 'relances', p.relances, 'a_courriel', p.courriel is not null,
        'pret', p.message is not null, 'accord', exists (select 1 from public.accords a where a.presentation_id = p.id),
        'a_relire', (select count(*) from public.echanges e where e.presentation_id = p.id and e.etat = 'propose'),
        'premier_le', (select min(e.cree_le) from public.envois e where e.presentation_id = p.id),
        'derniere', (select jsonb_build_object('le', r.recu_le, 'classement', r.classement, 'resume', r.resume, 'avant', r.statut_avant, 'apres', r.statut_apres)
                     from public.reponses_recues r where r.presentation_id = p.id order by r.id desc limit 1)) order by d.nom, p.rang)
      from public.presentations p join public.dossiers d on d.id = p.dossier_id join public.mandats m on m.dossier_id = d.id and m.autorisation_approche
      where not p.exclu), '[]'::jsonb),
    'vendeurs', coalesce((select jsonb_agg(jsonb_build_object(
        'numero', v.numero, 'nom', v.nom, 'courriel', v.courriel, 'note', v.note, 'statut_le', v.statut_le, 'cree_le', v.cree_le,
        -- Ce que la base sait déjà l'emporte sur la saisie : un mandat signé, une adresse laissée après avoir vu ses repreneurs.
        'statut', case when exists (select 1 from public.dossiers d join public.mandats m on m.dossier_id = d.id where d.siren = v.numero) then 'mandat_signe'
                       when v.statut in ('repere','lettre_envoyee','a_repondu') and exists (select 1 from public.prospects_vendeurs s where s.siren = v.numero) then 'interesse'
                       else v.statut end,
        'derniere', (select jsonb_build_object('le', r.recu_le, 'classement', r.classement, 'resume', r.resume, 'avant', r.statut_avant, 'apres', r.statut_apres)
                     from public.reponses_recues r where r.vendeur = v.numero order by r.id desc limit 1)) order by v.cree_le)
      from public.vendeurs_suivis v), '[]'::jsonb),
    'orphelines', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'le', r.recu_le, 'de', r.de, 'sujet', r.sujet, 'texte', left(r.texte, 600), 'classement', r.classement, 'resume', r.resume) order by r.id desc)
      from public.reponses_recues r where r.presentation_id is null and r.vendeur is null and not r.trie), '[]'::jsonb),
    'semaine', jsonb_build_object(
      'recues', (select count(*) from public.reponses_recues r where r.recu_le > now() - interval '7 days' and r.classement <> 'absence'),
      'positives', (select count(*) from public.reponses_recues r left join public.presentations p on p.id = r.presentation_id left join public.dossiers d on d.id = p.dossier_id
                    where r.recu_le > now() - interval '7 days' and r.classement = 'positive' and r.presentation_id is not null and not coalesce(d.essai, false)),
      'positives_essai', (select count(*) from public.reponses_recues r join public.presentations p on p.id = r.presentation_id join public.dossiers d on d.id = p.dossier_id
                    where r.recu_le > now() - interval '7 days' and r.classement = 'positive' and d.essai))
  ) else null end;
$$;

-- 6. Gestes des fondateurs sur le centre de commande.
create or replace function public.suivre_vendeur(p_code text, p_numero text, p_nom text, p_courriel text, p_note text) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.code_pilotage_bon(p_code) or p_numero !~ '^([0-9]{8}|[A-Z]{2}[0-9]{6})$' or length(btrim(coalesce(p_nom, ''))) < 2 then return false; end if;
  if p_courriel is not null and p_courriel <> '' and p_courriel !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return false; end if;
  insert into public.vendeurs_suivis(numero, nom, courriel, note) values (p_numero, left(btrim(p_nom), 200), nullif(lower(btrim(p_courriel)), ''), nullif(left(btrim(p_note), 500), ''))
  on conflict (numero) do update set nom = excluded.nom, courriel = coalesce(excluded.courriel, public.vendeurs_suivis.courriel), note = coalesce(excluded.note, public.vendeurs_suivis.note);
  return true;
end $$;

create or replace function public.changer_statut_vendeur(p_code text, p_numero text, p_statut text) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_n int;
begin
  if not public.code_pilotage_bon(p_code) or p_statut not in ('repere','lettre_envoyee','a_repondu','interesse','mandat_signe','pas_vendeur') then return false; end if;
  update public.vendeurs_suivis set statut = p_statut, statut_le = now() where numero = p_numero;
  get diagnostics v_n = row_count;
  return v_n = 1;
end $$;

-- Une réponse orpheline : la rattacher à un repreneur d'un dossier, ou l'écarter (publicité, erreur).
create or replace function public.trier_reponse(p_code text, p_reponse bigint, p_dossier uuid, p_siren text) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_r public.reponses_recues%rowtype; v_p public.presentations%rowtype; v_apres text;
begin
  if not public.code_pilotage_bon(p_code) then return false; end if;
  select * into v_r from public.reponses_recues where id = p_reponse and presentation_id is null and vendeur is null and not trie;
  if v_r.id is null then return false; end if;
  if p_dossier is null then
    update public.reponses_recues set trie = true where id = v_r.id;
    return true;
  end if;
  select * into v_p from public.presentations where dossier_id = p_dossier and repreneur_siren = p_siren and not exclu;
  if v_p.id is null then return false; end if;
  v_apres := case when v_r.classement = 'positive' and v_p.statut in ('identifie','contacte','relance','a_repondu') then 'interesse'
                  when v_r.classement <> 'absence' and v_p.statut in ('identifie','contacte','relance') then 'a_repondu' else v_p.statut end;
  insert into public.echanges(presentation_id, de, texte, etat) values (v_p.id, 'repreneur', v_r.texte, 'recu');
  if v_apres <> v_p.statut then update public.presentations set statut = v_apres, statut_le = now() where id = v_p.id; end if;
  update public.reponses_recues set presentation_id = v_p.id, statut_avant = v_p.statut, statut_apres = v_apres, trie = true where id = v_r.id;
  return true;
end $$;

revoke all on function public.recevoir_courriel(text,text,text,text,text,text,text,text), public.lire_dossier_serveur(text,uuid),
  public.proposer_reponse_serveur(text,uuid,text,text,text,text,text,jsonb,boolean), public.lire_centre(text),
  public.suivre_vendeur(text,text,text,text,text), public.changer_statut_vendeur(text,text,text), public.trier_reponse(text,bigint,uuid,text) from public;
grant execute on function public.recevoir_courriel(text,text,text,text,text,text,text,text), public.lire_dossier_serveur(text,uuid),
  public.proposer_reponse_serveur(text,uuid,text,text,text,text,text,jsonb,boolean), public.lire_centre(text),
  public.suivre_vendeur(text,text,text,text,text), public.changer_statut_vendeur(text,text,text), public.trier_reponse(text,bigint,uuid,text) to anon, authenticated;
