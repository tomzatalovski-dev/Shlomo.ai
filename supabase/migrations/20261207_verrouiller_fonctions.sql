-- Verrouillage des fonctions de la base (audit du 3 déc. 2026, priorité 1).
-- À appliquer SEULEMENT après avoir réglé SUPABASE_SECRET_KEY dans Vercel et redéployé :
-- sinon le site ne peut plus appeler la base.
-- Effet : seules la clé secrète du serveur (rôle service_role) et le propriétaire peuvent appeler les fonctions.
-- Les visiteurs anonymes, qui n'avaient déjà accès à aucune table, n'atteignent plus non plus les fonctions.

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- Les fonctions créées plus tard ne seront plus ouvertes d'office aux visiteurs.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public grant execute on functions to service_role;

-- Pour revenir en arrière (si le site ne répond plus) :
-- do $$ declare f record; begin for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and p.prokind = 'f' loop execute format('grant execute on function %s to anon', f.sig); end loop; end $$;
