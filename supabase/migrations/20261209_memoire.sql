-- La mémoire de Shlomo (9 déc. 2026).
-- Shlomo se souvient de chaque société qu'il a croisée, d'un dossier à l'autre : à qui il l'a présentée, ce qu'elle a répondu,
-- pourquoi elle a dit non, quand revenir, ce qu'elle cherche. Une recherche de repreneurs lit cette mémoire avant de classer.
-- Ajouts seulement : une table, des fonctions. Aucune table ni fonction existante n'est modifiée.
-- Données personnelles (UK GDPR) : la mémoire est tenue par société ; le résumé ne nomme personne ; chaque leçon s'efface seule
-- au bout de 24 mois ; un fondateur peut tout effacer pour une société (droit à l'effacement).

-- 1. Les leçons tirées des réponses : le pourquoi, que l'étape d'un dossier ne dit pas.
create table if not exists public.souvenirs (
  id bigint generated always as identity primary key,
  siren text not null,
  nom text,
  role text not null default 'repreneur' check (role in ('repreneur','vendeur','courtier')),
  dossier_id uuid references public.dossiers(id) on delete set null,
  presentation_id uuid references public.presentations(id) on delete set null,
  classement text,                                   -- positive, question, refus, stop, neutre…
  motif text check (motif is null or motif in ('metier','taille_petit','taille_grand','lieu','moment','prix','pas_acheteur','autre')),
  revenir_le date,                                   -- « revenez dans six mois » : pas de nouveau message avant
  cherche text,                                      -- ce qu'il dit vouloir acheter, s'il le dit
  resume text,                                       -- en quelques mots, sans nom de personne
  metiers text[] not null default '{}',              -- codes d'activité du dossier pour lequel il a répondu
  taille integer,                                    -- effectif du vendeur de ce dossier
  region text,                                       -- région du vendeur de ce dossier
  essai boolean not null default false,
  source text not null default 'reponse' check (source in ('reponse','fondateur')),
  cree_le timestamptz not null default now(),
  garder_jusqu_au timestamptz not null default now() + interval '24 months'
);
alter table public.souvenirs enable row level security;
create index if not exists souvenirs_siren on public.souvenirs(siren);

-- Les codes d'activité d'un dossier : ceux gardés à la signature, à défaut celui du registre.
create or replace function public.codes_du_dossier(p_fiche jsonb) returns text[] language sql immutable set search_path to '' as $$
  select coalesce(
    (select array_agg(distinct m->>'code') from jsonb_array_elements(case when jsonb_typeof(p_fiche->'metiers') = 'array' then p_fiche->'metiers' else '[]'::jsonb end) m where coalesce(m->>'code','') <> ''),
    case when coalesce(p_fiche->>'codeActivite','') <> '' then array[p_fiche->>'codeActivite'] else '{}'::text[] end);
$$;

-- L'effectif d'un dossier : celui retenu à la signature, sinon le premier nombre de l'effectif publié.
create or replace function public.taille_du_dossier(p_fiche jsonb) returns integer language sql immutable set search_path to '' as $$
  select coalesce(case when p_fiche->>'taille' ~ '^[0-9]{1,6}$' then (p_fiche->>'taille')::int end,
                  (substring(coalesce(p_fiche->>'effectif','') from '([0-9]{1,6})'))::int);
$$;

-- 2. Retenir une leçon (serveur, après lecture d'une réponse ; ou fondateur depuis la page Mémoire).
create or replace function public.retenir(p_cle text, p_siren text, p_nom text, p_role text, p_dossier uuid, p_classement text, p_motif text, p_revenir_le date, p_cherche text, p_resume text)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_d public.dossiers%rowtype; v_p uuid; v_id bigint;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  if coalesce(p_siren, '') !~ '^([0-9]{8,9}|[A-Z]{2}[0-9]{6})$' then return null; end if;
  if p_dossier is not null then select * into v_d from public.dossiers d where d.id = p_dossier; end if;
  if v_d.id is not null then select p.id into v_p from public.presentations p where p.dossier_id = v_d.id and p.repreneur_siren = p_siren limit 1; end if;
  insert into public.souvenirs(siren, nom, role, dossier_id, presentation_id, classement, motif, revenir_le, cherche, resume, metiers, taille, region, essai, source)
  values (p_siren, left(p_nom, 200), case when p_role in ('repreneur','vendeur','courtier') then p_role else 'repreneur' end, v_d.id, v_p,
          left(p_classement, 20),
          case when p_motif in ('metier','taille_petit','taille_grand','lieu','moment','prix','pas_acheteur','autre') then p_motif end,
          case when p_revenir_le between current_date and current_date + 1095 then p_revenir_le end,
          nullif(left(btrim(coalesce(p_cherche, '')), 300), ''), nullif(left(btrim(coalesce(p_resume, '')), 300), ''),
          coalesce(public.codes_du_dossier(v_d.fiche), '{}'), public.taille_du_dossier(v_d.fiche), v_d.fiche->>'region', coalesce(v_d.essai, false), 'reponse')
  returning id into v_id;
  return v_id;
end $$;

-- 3. Ce que Shlomo sait de ces sociétés, pour la recherche de repreneurs (serveur).
-- Pour chaque numéro : ses passages dans les dossiers (étape atteinte, métiers et taille du vendeur), ses leçons,
-- ce qu'il a dit chercher, et s'il s'est opposé à tout contact. Les essais ne sont lus que si p_essais.
create or replace function public.lire_memoire(p_cle text, p_sirens text[], p_essais boolean)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) and coalesce(array_length(p_sirens, 1), 0) <= 400 then coalesce((
    select jsonb_object_agg(s.siren, jsonb_build_object(
      'oppose', exists (select 1 from public.oppositions o where o.siren = s.siren),
      'passages', coalesce((select jsonb_agg(jsonb_build_object('dossier', d.id, 'statut', p.statut, 'le', coalesce(p.statut_le, p.presente_le),
            'contacte', exists (select 1 from public.envois e where e.presentation_id = p.id),
            'metiers', public.codes_du_dossier(d.fiche), 'taille', public.taille_du_dossier(d.fiche), 'region', d.fiche->>'region') order by p.presente_le)
          from public.presentations p join public.dossiers d on d.id = p.dossier_id
          where p.repreneur_siren = s.siren and (p_essais or not d.essai)), '[]'::jsonb),
      'lecons', coalesce((select jsonb_agg(jsonb_build_object('le', v.cree_le, 'classement', v.classement, 'motif', v.motif, 'revenir_le', v.revenir_le,
            'cherche', v.cherche, 'metiers', v.metiers, 'taille', v.taille, 'region', v.region) order by v.cree_le)
          from public.souvenirs v where v.siren = s.siren and v.role = 'repreneur' and (p_essais or not v.essai)), '[]'::jsonb),
      'envies', coalesce((select jsonb_agg(jsonb_build_object('le', c.cree_le, 'metiers', c.metiers, 'zones', c.zones, 'taille', c.taille) order by c.cree_le)
          from public.criteres_acheteurs c left join public.presentations p on p.id = c.presentation_id left join public.dossiers d on d.id = p.dossier_id
          where c.repreneur_siren = s.siren and (p_essais or not coalesce(d.essai, false))), '[]'::jsonb)))
    from (select distinct unnest(p_sirens) as siren) s), '{}'::jsonb) else null end;
$$;

-- 4. Les repreneurs « chauds » : ceux qui ont dit oui (ou dit ce qu'ils cherchent) sur un autre dossier.
-- Un deal en amène un autre : ils sont proposés d'office aux dossiers suivants qui leur ressemblent.
create or replace function public.lire_chauds(p_cle text, p_essais boolean)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) then coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('siren', p.repreneur_siren, 'nom', max(p.repreneur_nom), 'le', max(coalesce(p.statut_le, p.presente_le)),
           'metiers', (select coalesce(array_agg(distinct c), '{}') from public.presentations p2 join public.dossiers d2 on d2.id = p2.dossier_id, unnest(public.codes_du_dossier(d2.fiche)) c
                       where p2.repreneur_siren = p.repreneur_siren and p2.statut in ('interesse','confidentialite_signee','rendez_vous','offre','conclu') and (p_essais or not d2.essai)),
           'cherche', (select string_agg(c.metiers, ' ; ') from public.criteres_acheteurs c where c.repreneur_siren = p.repreneur_siren)) x
    from public.presentations p join public.dossiers d on d.id = p.dossier_id
    where (p.statut in ('interesse','confidentialite_signee','rendez_vous','offre','conclu') or exists (select 1 from public.criteres_acheteurs c where c.repreneur_siren = p.repreneur_siren))
      and (p_essais or not d.essai)
      and not exists (select 1 from public.oppositions o where o.siren = p.repreneur_siren)
      and coalesce(p.statut_le, p.presente_le) > now() - interval '24 months'
    group by p.repreneur_siren order by max(coalesce(p.statut_le, p.presente_le)) desc limit 40) t), '[]'::jsonb) else null end;
$$;

-- 5. Ce que les issues réelles apprennent au classement : pour chaque repreneur contacté sur un dossier réel,
-- ses raisons au moment du classement et ce qu'il est devenu. Le calcul des poids se fait sur le serveur (lib/memoire.ts).
create or replace function public.lire_issues(p_cle text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) then coalesce((select jsonb_agg(jsonb_build_object(
      'profil', p.profil, 'raisons', p.raisons, 'statut', p.statut, 'statut_le', p.statut_le,
      'premier_le', (select min(e.cree_le) from public.envois e where e.presentation_id = p.id and not e.essai)))
    from public.presentations p join public.dossiers d on d.id = p.dossier_id
    where not d.essai and exists (select 1 from public.envois e where e.presentation_id = p.id and not e.essai)), '[]'::jsonb) else null end;
$$;

-- 6. La page Mémoire des fondateurs (code de pilotage) : toutes les sociétés connues, et la fiche de l'une d'elles.
create or replace function public.lire_memoire_pilotage(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then jsonb_build_object(
    'repreneurs', coalesce((select jsonb_agg(r order by r->>'dernier' desc) from (
      select jsonb_build_object('siren', p.repreneur_siren, 'nom', max(p.repreneur_nom), 'ville', max(p.ville),
        'dossiers', count(distinct p.dossier_id), 'dossiers_reels', count(distinct p.dossier_id) filter (where not d.essai),
        'meilleur', (array_agg(p.statut order by array_position(array['identifie','contacte','relance','sans_suite','a_repondu','interesse','confidentialite_signee','rendez_vous','offre','conclu'], p.statut) desc))[1],
        'dernier', max(coalesce(p.statut_le, p.presente_le)),
        'oppose', exists (select 1 from public.oppositions o where o.siren = p.repreneur_siren),
        'lecon', (select jsonb_build_object('motif', v.motif, 'revenir_le', v.revenir_le, 'resume', v.resume, 'le', v.cree_le, 'essai', v.essai) from public.souvenirs v where v.siren = p.repreneur_siren order by v.cree_le desc limit 1),
        'cherche', (select c.metiers from public.criteres_acheteurs c where c.repreneur_siren = p.repreneur_siren order by c.cree_le desc limit 1),
        'essai', bool_and(d.essai)) r
      from public.presentations p join public.dossiers d on d.id = p.dossier_id group by p.repreneur_siren) t), '[]'::jsonb),
    'vendeurs', coalesce((select jsonb_agg(jsonb_build_object('siren', x.siren, 'nom', x.nom, 'statut', x.statut, 'le', x.le, 'essai', x.essai) order by x.le desc) from (
        select d.siren, d.nom, case when m.id is not null then 'mandat_signe' else 'analyse' end statut, d.cree_le le, d.essai from public.dossiers d left join public.mandats m on m.dossier_id = d.id
        union all
        select v.numero, v.nom, v.statut, v.statut_le, false from public.vendeurs_suivis v where not exists (select 1 from public.dossiers d where d.siren = v.numero)) x), '[]'::jsonb),
    'courtiers', coalesce((select jsonb_agg(jsonb_build_object('nom', c.nom, 'transmis', c.n, 'acceptes', c.acc, 'conclus', c.concl, 'dernier', c.le) order by c.le desc) from (
        select t.courtier nom, count(*) n, count(*) filter (where t.statut in ('accepte','conclu')) acc, count(*) filter (where t.statut = 'conclu') concl, max(t.statut_le) le
        from public.transmissions_courtier t group by t.courtier
        union all
        select coalesce(nullif(ci.cabinet, ''), ci.nom), 0, 0, 0, ci.cree_le from public.courtiers_interesses ci) c), '[]'::jsonb)
  ) else null end;
$$;

create or replace function public.lire_fiche_memoire(p_code text, p_siren text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.code_pilotage_bon(p_code) then jsonb_build_object(
    'siren', p_siren,
    'nom', coalesce((select p.repreneur_nom from public.presentations p where p.repreneur_siren = p_siren limit 1), (select d.nom from public.dossiers d where d.siren = p_siren limit 1), (select v.nom from public.vendeurs_suivis v where v.numero = p_siren)),
    'oppose', exists (select 1 from public.oppositions o where o.siren = p_siren),
    'passages', coalesce((select jsonb_agg(jsonb_build_object('dossier', d.id, 'dossier_nom', d.nom, 'essai', d.essai, 'rang', p.rang, 'score', p.score, 'statut', p.statut,
        'le', coalesce(p.statut_le, p.presente_le), 'presente_le', p.presente_le, 'exclu', p.exclu, 'raison', p.raisons->>0,
        'reponses', (select coalesce(jsonb_agg(jsonb_build_object('le', r.recu_le, 'classement', r.classement, 'resume', r.resume) order by r.id), '[]'::jsonb) from public.reponses_recues r where r.presentation_id = p.id),
        'envois', (select count(*) from public.envois e where e.presentation_id = p.id)) order by p.presente_le desc)
      from public.presentations p join public.dossiers d on d.id = p.dossier_id where p.repreneur_siren = p_siren), '[]'::jsonb),
    'lecons', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'le', v.cree_le, 'classement', v.classement, 'motif', v.motif, 'revenir_le', v.revenir_le, 'cherche', v.cherche,
        'resume', v.resume, 'essai', v.essai, 'source', v.source, 'garder_jusqu_au', v.garder_jusqu_au) order by v.cree_le desc) from public.souvenirs v where v.siren = p_siren), '[]'::jsonb),
    'envies', coalesce((select jsonb_agg(jsonb_build_object('le', c.cree_le, 'metiers', c.metiers, 'zones', c.zones, 'taille', c.taille, 'note', c.note) order by c.cree_le desc) from public.criteres_acheteurs c where c.repreneur_siren = p_siren), '[]'::jsonb),
    'vendeur', (select jsonb_build_object('dossiers', count(*), 'mandat', bool_or(exists (select 1 from public.mandats m where m.dossier_id = d.id))) from public.dossiers d where d.siren = p_siren having count(*) > 0)
  ) else null end;
$$;

-- 7. Le fondateur note lui-même une leçon (appel reçu, rencontre) : même effet qu'une réponse lue.
create or replace function public.noter_lecon(p_code text, p_siren text, p_motif text, p_revenir_le date, p_cherche text, p_resume text)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_id bigint; v_nom text;
begin
  if not public.code_pilotage_bon(p_code) or coalesce(p_siren, '') !~ '^([0-9]{8,9}|[A-Z]{2}[0-9]{6})$' then return null; end if;
  select p.repreneur_nom into v_nom from public.presentations p where p.repreneur_siren = p_siren limit 1;
  insert into public.souvenirs(siren, nom, classement, motif, revenir_le, cherche, resume, source)
  values (p_siren, v_nom, case when p_motif is null then 'neutre' else 'refus' end,
          case when p_motif in ('metier','taille_petit','taille_grand','lieu','moment','prix','pas_acheteur','autre') then p_motif end,
          case when p_revenir_le between current_date and current_date + 1095 then p_revenir_le end,
          nullif(left(btrim(coalesce(p_cherche, '')), 300), ''), nullif(left(btrim(coalesce(p_resume, '')), 300), ''), 'fondateur')
  returning id into v_id;
  return v_id;
end $$;

-- 8. Droit à l'effacement : tout ce que Shlomo a retenu d'une société et de son décideur. Sauf demande contraire,
-- la société reste sur la liste d'opposition (on garde seulement de quoi ne plus jamais l'écrire, comme le permet l'ICO).
-- Les lignes protégées par un accord de confidentialité signé restent : elles appartiennent au dossier du vendeur.
create or replace function public.oublier_societe(p_code text, p_siren text, p_opposer boolean)
returns integer language plpgsql security definer set search_path to '' as $$
declare v_n int := 0; v_m int; v_nom text;
begin
  if not public.code_pilotage_bon(p_code) or coalesce(p_siren, '') !~ '^([0-9]{8,9}|[A-Z]{2}[0-9]{6})$' then return null; end if;
  select p.repreneur_nom into v_nom from public.presentations p where p.repreneur_siren = p_siren limit 1;
  delete from public.souvenirs where siren = p_siren; get diagnostics v_m = row_count; v_n := v_n + v_m;
  delete from public.criteres_acheteurs where repreneur_siren = p_siren; get diagnostics v_m = row_count; v_n := v_n + v_m;
  delete from public.echanges e using public.presentations p
    where p.id = e.presentation_id and p.repreneur_siren = p_siren and not exists (select 1 from public.accords a where a.presentation_id = p.id);
  get diagnostics v_m = row_count; v_n := v_n + v_m;
  update public.reponses_recues r set texte = '[effacé à la demande]', resume = null, de = '[effacé]'
    from public.presentations p where p.id = r.presentation_id and p.repreneur_siren = p_siren;
  get diagnostics v_m = row_count; v_n := v_n + v_m;
  update public.presentations p set decideur = null, qualite = null, message = null, courriel = null, telephone = null, courriel_source = null, site = null, signaux = '[]'::jsonb, briefings = null
    where p.repreneur_siren = p_siren and not exists (select 1 from public.accords a where a.presentation_id = p.id);
  get diagnostics v_m = row_count; v_n := v_n + v_m;
  if coalesce(p_opposer, true) then
    insert into public.oppositions(siren, nom) values (p_siren, v_nom) on conflict (siren) do nothing;
    update public.presentations p set canal = 'refus_demarchage',
      statut = case when p.statut in ('identifie','contacte','relance','a_repondu','interesse') then 'sans_suite' else p.statut end, statut_le = now()
    where p.repreneur_siren = p_siren and not exists (select 1 from public.accords a where a.presentation_id = p.id);
  end if;
  return v_n;
end $$;

-- 9. Durée de conservation : chaque leçon s'efface seule à son terme (24 mois), et les envies d'achat de plus de 24 mois aussi.
create or replace function public.purger_memoire(p_cle text)
returns integer language plpgsql security definer set search_path to '' as $$
declare v_n int; v_m int;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  delete from public.souvenirs where garder_jusqu_au < now(); get diagnostics v_n = row_count;
  delete from public.criteres_acheteurs where cree_le < now() - interval '24 months'; get diagnostics v_m = row_count;
  return v_n + v_m;
end $$;

-- Seul le serveur (clé secrète, rôle service_role) appelle ces fonctions, comme toutes les autres depuis le verrouillage du 7 déc.
revoke all on table public.souvenirs from anon, authenticated;
revoke execute on function public.codes_du_dossier(jsonb) from public, anon, authenticated;
revoke execute on function public.taille_du_dossier(jsonb) from public, anon, authenticated;
revoke execute on function public.retenir(text, text, text, text, uuid, text, text, date, text, text) from public, anon, authenticated;
revoke execute on function public.lire_memoire(text, text[], boolean) from public, anon, authenticated;
revoke execute on function public.lire_chauds(text, boolean) from public, anon, authenticated;
revoke execute on function public.lire_issues(text) from public, anon, authenticated;
revoke execute on function public.lire_memoire_pilotage(text) from public, anon, authenticated;
revoke execute on function public.lire_fiche_memoire(text, text) from public, anon, authenticated;
revoke execute on function public.noter_lecon(text, text, text, date, text, text) from public, anon, authenticated;
revoke execute on function public.oublier_societe(text, text, boolean) from public, anon, authenticated;
revoke execute on function public.purger_memoire(text) from public, anon, authenticated;
grant execute on function public.codes_du_dossier(jsonb) to service_role;
grant execute on function public.taille_du_dossier(jsonb) to service_role;
grant execute on function public.retenir(text, text, text, text, uuid, text, text, date, text, text) to service_role;
grant execute on function public.lire_memoire(text, text[], boolean) to service_role;
grant execute on function public.lire_chauds(text, boolean) to service_role;
grant execute on function public.lire_issues(text) to service_role;
grant execute on function public.lire_memoire_pilotage(text) to service_role;
grant execute on function public.lire_fiche_memoire(text, text) to service_role;
grant execute on function public.noter_lecon(text, text, text, date, text, text) to service_role;
grant execute on function public.oublier_societe(text, text, boolean) to service_role;
grant execute on function public.purger_memoire(text) to service_role;
