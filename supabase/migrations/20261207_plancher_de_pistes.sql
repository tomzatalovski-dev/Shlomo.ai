-- Méthode Shlomo, brique 1 : le plancher de pistes (recherche continue après le mandat).
-- Deux fonctions, appelées seulement avec la clé du serveur (rôle service_role) et le contrôle cle_serveur_bonne.
-- Aucune table nouvelle, aucune colonne nouvelle.

-- Les dossiers dont l'approche est autorisée, avec ce qu'il faut pour relancer la recherche :
-- numéro du vendeur, activités gardées à la signature, toutes les sociétés déjà présentées (rayées comprises), date du dernier ajout.
create or replace function public.lire_a_completer(p_cle text)
returns jsonb
language sql
stable security definer
set search_path to ''
as $$
  select case when public.cle_serveur_bonne(p_cle) then coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'nom', d.nom, 'siren', d.siren, 'essai', d.essai, 'qualite', d.qualite,
      'metiers', d.fiche->'metiers', 'taille', d.fiche->'taille', 'codeActivite', d.fiche->>'codeActivite',
      'dernier_ajout', (select max(e.cree_le) from public.evenements e where e.dossier_id = d.id and e.texte like 'Recherche continue%'),
      'presentations', coalesce((select jsonb_agg(jsonb_build_object('siren', p.repreneur_siren, 'statut', p.statut, 'canal', p.canal, 'exclu', p.exclu))
        from public.presentations p where p.dossier_id = d.id), '[]'::jsonb)) order by m.signe_le)
    from public.dossiers d join public.mandats m on m.dossier_id = d.id and m.autorisation_approche), '[]'::jsonb) else null end;
$$;

-- Ajoute de nouveaux repreneurs à un dossier, à la suite des premiers. Une société déjà présentée n'est jamais ajoutée deux fois ;
-- une société inscrite sur la liste d'opposition est marquée comme à la signature. Une ligne va au fil du vendeur.
-- Rend le nombre de repreneurs réellement ajoutés, ou null si la clé est fausse ou le dossier inconnu.
create or replace function public.ajouter_repreneurs(p_cle text, p_dossier uuid, p_repreneurs jsonb, p_texte text)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare v_rang int; v_ajoutes int := 0; r jsonb;
begin
  if not public.cle_serveur_bonne(p_cle) then return null; end if;
  if not exists (select 1 from public.dossiers d join public.mandats m on m.dossier_id = d.id and m.autorisation_approche where d.id = p_dossier) then return null; end if;
  if jsonb_typeof(p_repreneurs) <> 'array' or jsonb_array_length(p_repreneurs) > 10 then raise exception 'Liste de repreneurs invalide'; end if;
  select coalesce(max(rang), 0) into v_rang from public.presentations where dossier_id = p_dossier;
  for r in select * from jsonb_array_elements(p_repreneurs) loop
    continue when coalesce(r->>'siren', '') = '' or exists (select 1 from public.presentations p where p.dossier_id = p_dossier and p.repreneur_siren = r->>'siren');
    v_rang := v_rang + 1;
    insert into public.presentations(dossier_id, rang, repreneur_siren, repreneur_nom, ville, effectif, profil, score, raisons, canal)
    values (p_dossier, v_rang, r->>'siren', left(r->>'nom', 200), r->>'ville', r->>'effectif', r->>'profil',
            (r->>'score')::int, coalesce(r->'raisons', '[]'::jsonb),
            case when exists (select 1 from public.oppositions o where o.siren = r->>'siren') then 'refus_demarchage' else null end);
    v_ajoutes := v_ajoutes + 1;
  end loop;
  insert into public.evenements(dossier_id, texte) values (p_dossier, left(btrim(p_texte), 200));
  return v_ajoutes;
end $$;

revoke execute on function public.lire_a_completer(text) from public, anon, authenticated;
revoke execute on function public.ajouter_repreneurs(text, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.lire_a_completer(text) to service_role;
grant execute on function public.ajouter_repreneurs(text, uuid, jsonb, text) to service_role;
