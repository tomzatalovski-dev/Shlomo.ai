-- Méthode Shlomo, brique 3 : le journal de chasse du lundi.
-- Les dossiers à qui écrire : signataire vérifié, approche autorisée. Clé du serveur seulement.
create or replace function public.lire_dossiers_chasse(p_cle text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.cle_serveur_bonne(p_cle) then coalesce((select jsonb_agg(jsonb_build_object('jeton', d.jeton, 'nom', d.nom, 'courriel', d.courriel, 'essai', d.essai) order by m.signe_le)
    from public.dossiers d join public.mandats m on m.dossier_id = d.id and m.autorisation_approche where d.qualite = 'validee'), '[]'::jsonb) else null end;
$$;
revoke execute on function public.lire_dossiers_chasse(text) from public, anon, authenticated;
grant execute on function public.lire_dossiers_chasse(text) to service_role;
