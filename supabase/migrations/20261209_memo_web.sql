-- Mémoire des recherches web (9 déc. 2026, fil « Rendre le moteur puissant et peu coûteux »).
-- Ce qu'une recherche web a trouvé sur une société (son site, ses annonces) est gardé trois semaines
-- et relu au lieu de relancer la recherche : l'atelier, après le mandat, relit la veille faite pendant l'analyse,
-- et un repreneur qui revient pour un autre vendeur n'est pas recherché deux fois.
-- Ajouts seulement : une table et deux fonctions. Rien d'existant n'est modifié.
-- Pour revenir en arrière : drop function garder_memo_web(text, text, text, jsonb); drop function lire_memo_web(text, text, text, integer); drop table memo_web;

create table if not exists memo_web (
  genre text not null,
  cle text not null,
  valeur jsonb not null,
  cree_le timestamptz not null default now(),
  primary key (genre, cle)
);
alter table memo_web enable row level security;
-- Aucune règle d'accès : seule la clé secrète du serveur, par les deux fonctions ci-dessous, lit et écrit.
revoke all on memo_web from public, anon, authenticated;

create or replace function lire_memo_web(p_cle_serveur text, p_genre text, p_cle text, p_jours integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare v jsonb;
begin
  if not exists (select 1 from reglages where cle = 'cle_serveur' and valeur = p_cle_serveur) then return null; end if;
  select valeur into v from memo_web
   where genre = p_genre and cle = p_cle and cree_le > now() - make_interval(days => least(greatest(coalesce(p_jours, 21), 1), 90));
  return v;
end $$;

create or replace function garder_memo_web(p_cle_serveur text, p_genre text, p_cle text, p_valeur jsonb)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not exists (select 1 from reglages where cle = 'cle_serveur' and valeur = p_cle_serveur) then return false; end if;
  if p_genre !~ '^[a-z_]{2,20}$' or length(coalesce(p_cle, '')) not between 1 and 120 or p_valeur is null or length(p_valeur::text) > 20000 then return false; end if;
  insert into memo_web (genre, cle, valeur) values (p_genre, p_cle, p_valeur)
  on conflict (genre, cle) do update set valeur = excluded.valeur, cree_le = now();
  -- Ménage : rien n'est gardé plus de quatre-vingt-dix jours.
  delete from memo_web where cree_le < now() - interval '90 days';
  return true;
end $$;

revoke execute on function lire_memo_web(text, text, text, integer) from public, anon, authenticated;
revoke execute on function garder_memo_web(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function lire_memo_web(text, text, text, integer) to service_role;
grant execute on function garder_memo_web(text, text, text, jsonb) to service_role;
