-- Méthode Shlomo, brique 2 : chaque « non » nous apprend.
-- Trois colonnes sur les présentations, trois fonctions (clé du serveur seulement), et la page de suivi qui les lit.

alter table public.presentations
  add column if not exists raison_refus text check (raison_refus in ('pas_maintenant','trop_loin','taille','pas_notre_metier','prix','autre_envie','autre')),
  add column if not exists envie text,
  add column if not exists retour_le date,
  add column if not exists deja_contacte_le timestamptz,
  add column if not exists recontacte_le timestamptz;

-- La raison d'un refus reçu par courriel, et la date de retour quand c'est « pas maintenant ». Une ligne va au fil du vendeur.
create or replace function public.noter_refus(p_cle text, p_dossier uuid, p_siren text, p_raison text, p_retour date, p_envie text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_p public.presentations%rowtype;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  if p_raison not in ('pas_maintenant','trop_loin','taille','pas_notre_metier','prix','autre_envie','autre') then p_raison := 'autre'; end if;
  select * into v_p from public.presentations p where p.dossier_id = p_dossier and p.repreneur_siren = p_siren;
  if v_p.id is null then return false; end if;
  update public.presentations set raison_refus = p_raison, envie = left(nullif(btrim(p_envie), ''), 200),
    retour_le = case when p_retour > current_date and p_retour < current_date + 730 then p_retour else null end
  where id = v_p.id;
  insert into public.evenements(dossier_id, presentation_id, texte) values (p_dossier, v_p.id,
    v_p.repreneur_nom || ' : raison du refus, ' || case p_raison when 'pas_maintenant' then 'pas le bon moment' when 'trop_loin' then 'trop loin'
      when 'taille' then 'trop petite ou trop grande' when 'pas_notre_metier' then 'pas notre métier' when 'prix' then 'le prix'
      when 'autre_envie' then 'cherche autre chose' else 'autre raison' end);
  return true;
end $$;

-- Chaque matin : les repreneurs dont la date de retour est venue repassent dans la liste « à préparer ».
-- Un silence (deux relances, puis classé sans suite) est recontacté une seule fois, 90 jours après.
-- Jamais : une société sur la liste d'opposition, rayée par le vendeur, ou qui a signé l'accord ; ni un dossier sans autorisation d'approche.
create or replace function public.reveiller_pistes(p_cle text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_rendus jsonb := '[]'::jsonb; r record;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  for r in
    select p.id, p.dossier_id, p.repreneur_siren, p.repreneur_nom from public.presentations p
    join public.mandats m on m.dossier_id = p.dossier_id and m.autorisation_approche
    join public.dossiers d on d.id = p.dossier_id and coalesce(d.qualite, '') <> 'refusee'
    where p.statut = 'sans_suite' and not p.exclu and coalesce(p.canal, '') <> 'refus_demarchage'
      and not exists (select 1 from public.accords a where a.presentation_id = p.id)
      and not exists (select 1 from public.oppositions o where o.siren = p.repreneur_siren)
      and not exists (select 1 from public.presentations c where c.dossier_id = p.dossier_id and c.statut = 'conclu')
      and ((p.retour_le is not null and p.retour_le <= current_date)
        or (p.retour_le is null and p.raison_refus is null and p.recontacte_le is null and p.relances >= 2 and p.statut_le < now() - interval '90 days'))
    limit 20
  loop
    update public.presentations p set
      deja_contacte_le = coalesce(p.deja_contacte_le, (select min(e.cree_le) from public.envois e where e.presentation_id = p.id), p.statut_le),
      statut = 'identifie', statut_le = now(), canal = null, message = null, relances = 0, retour_le = null, recontacte_le = now()
    where p.id = r.id;
    insert into public.evenements(dossier_id, presentation_id, texte) values (r.dossier_id, r.id, 'Retour prévu : Shlomo reprend contact avec ' || r.repreneur_nom);
    v_rendus := v_rendus || jsonb_build_object('dossier', r.dossier_id, 'siren', r.repreneur_siren, 'nom', r.repreneur_nom);
  end loop;
  return v_rendus;
end $$;

-- Le plancher de pistes lit aussi la raison de chaque refus, pour ajuster la recherche suivante.
create or replace function public.lire_a_completer(p_cle text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'nom', d.nom, 'siren', d.siren, 'essai', d.essai, 'qualite', d.qualite,
      'metiers', d.fiche->'metiers', 'taille', d.fiche->'taille', 'codeActivite', d.fiche->>'codeActivite',
      'dernier_ajout', (select max(e.cree_le) from public.evenements e where e.dossier_id = d.id and e.texte like 'Recherche continue%'),
      'presentations', coalesce((select jsonb_agg(jsonb_build_object('siren', p.repreneur_siren, 'statut', p.statut, 'canal', p.canal, 'exclu', p.exclu, 'raison', p.raison_refus))
        from public.presentations p where p.dossier_id = d.id), '[]'::jsonb)) order by m.signe_le)
    from public.dossiers d join public.mandats m on m.dossier_id = d.id and m.autorisation_approche), '[]'::jsonb) else null end;
$$;

revoke execute on function public.noter_refus(text, uuid, text, text, date, text) from public, anon, authenticated;
revoke execute on function public.reveiller_pistes(text) from public, anon, authenticated;
grant execute on function public.noter_refus(text, uuid, text, text, date, text) to service_role;
grant execute on function public.reveiller_pistes(text) to service_role;

-- La page de suivi du vendeur lit la raison des refus et les dates de retour (journal de chasse, message de recontact).
create or replace function public.lire_suivi(p_jeton uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'societe', jsonb_build_object('siren', d.siren, 'nom', d.nom),
    'fiche', d.fiche,
    'jeton_fiche', d.jeton_fiche,
    'presentation', d.presentation,
    'fourchette', d.fourchette, 'qualite', d.qualite, 'courriel', d.courriel,
    'creneaux', d.creneaux,
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', doc.id, 'nom', doc.nom, 'taille', doc.taille, 'depose_le', doc.depose_le,
        'consultations', coalesce((select jsonb_agg(jsonb_build_object('nom', x.nom, 'vu_le', x.vu_le) order by x.vu_le desc) from (
            select p.repreneur_nom as nom, max(c.vu_le) as vu_le from public.consultations c join public.presentations p on p.id = c.presentation_id
            where c.document_id = doc.id group by p.repreneur_nom) x), '[]'::jsonb)) order by doc.depose_le)
        from public.documents doc where doc.dossier_id = d.id), '[]'::jsonb),
    'mandat', (select jsonb_build_object('signataire', m.signataire, 'signe_le', m.signe_le, 'autorisation_approche', m.autorisation_approche, 'version', m.version, 'numero', m.numero, 'echeance', m.echeance)
               from public.mandats m where m.dossier_id = d.id),
    'presentations', coalesce((select jsonb_agg(jsonb_build_object(
        'siren', p.repreneur_siren, 'nom', p.repreneur_nom, 'rang', p.rang, 'ville', p.ville, 'effectif', p.effectif,
        'profil', p.profil, 'score', p.score, 'raisons', p.raisons, 'statut', p.statut, 'exclu', p.exclu, 'presente_le', p.presente_le,
        'decideur', p.decideur, 'qualite', p.qualite, 'message', p.message, 'canal', p.canal, 'site', p.site, 'signaux', p.signaux,
        'revelation', p.revelation, 'rendez_vous', p.rendez_vous, 'offres', public.offres_de(p.id),
        'raison_refus', p.raison_refus, 'retour_le', p.retour_le, 'deja_contacte_le', p.deja_contacte_le, 'statut_le', p.statut_le,
        'accord', (select jsonb_build_object('signataire', a.signataire, 'qualite', a.qualite, 'signe_le', a.signe_le) from public.accords a where a.presentation_id = p.id))
        order by p.rang) from public.presentations p where p.dossier_id = d.id), '[]'::jsonb),
    'evenements', coalesce((select jsonb_agg(jsonb_build_object('texte', e.texte, 'cree_le', e.cree_le) order by e.cree_le desc, e.id desc)
        from public.evenements e where e.dossier_id = d.id), '[]'::jsonb))
  from public.dossiers d where d.jeton = p_jeton;
$$;
