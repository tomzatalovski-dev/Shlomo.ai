-- Le tour du matin cherche l'adresse des décideurs qui n'en ont pas encore : approches préparées avant le branchement
-- du service de coordonnées, ou recherche qui n'avait rien donné à temps. Une recherche est tentée une seule fois :
-- sans résultat, la présentation est marquée « introuvable » et l'équipe saisit l'adresse à la main.

create or replace function public.coordonnees_a_chercher(p_cle text, p_max int default 6)
returns table (dossier uuid, siren text, nom text, decideur text, site text)
language plpgsql security definer set search_path to ''
as $$
begin
  if not exists (select 1 from public.reglages r where r.cle = 'cle_serveur' and r.valeur = p_cle) then return; end if;
  return query
    select p.dossier_id, p.repreneur_siren, p.repreneur_nom, p.decideur, p.site
    from public.presentations p
    join public.dossiers d on d.id = p.dossier_id
    where p.courriel is null and p.courriel_source is null and not p.exclu
      and coalesce(p.canal, 'a_envoyer') = 'a_envoyer' and p.statut = 'identifie'
      and p.message is not null and nullif(btrim(p.decideur), '') is not null
      -- Dossiers britanniques seulement, et dont le signataire est vérifié (ou d'essai) : pas de crédit dépensé pour un mandat douteux.
      and d.siren ~ '^([0-9]{8}|[A-Z]{2}[0-9]{6})$'
      and (d.qualite = 'validee' or d.essai)
      and exists (select 1 from public.mandats m where m.dossier_id = d.id)
    order by p.prepare_le nulls last
    limit least(greatest(p_max, 0), 20);
end $$;

create or replace function public.noter_coordonnees_cherchees(p_cle text, p_dossier uuid, p_siren text, p_courriel text, p_telephone text)
returns boolean
language plpgsql security definer set search_path to ''
as $$
declare v_n int;
begin
  if not exists (select 1 from public.reglages r where r.cle = 'cle_serveur' and r.valeur = p_cle) then return false; end if;
  if p_courriel is not null and p_courriel !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then p_courriel := null; end if;
  -- Une adresse saisie à la main n'est jamais remplacée.
  update public.presentations p set
      courriel = coalesce(p.courriel, nullif(lower(left(p_courriel, 250)), '')),
      courriel_source = case when p.courriel is not null then p.courriel_source when nullif(p_courriel, '') is not null then 'service' else 'introuvable' end,
      telephone = coalesce(p.telephone, nullif(left(p_telephone, 40), ''))
    where p.dossier_id = p_dossier and p.repreneur_siren = p_siren and not p.exclu;
  get diagnostics v_n = row_count;
  return v_n = 1;
end $$;

revoke execute on function public.coordonnees_a_chercher(text, int) from public, anon, authenticated;
revoke execute on function public.noter_coordonnees_cherchees(text, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.coordonnees_a_chercher(text, int) to service_role;
grant execute on function public.noter_coordonnees_cherchees(text, uuid, text, text, text) to service_role;
