-- Passe de sécurité du 8 déc. 2026.
-- Les tables sont déjà sous RLS sans politique (rien n'est lisible sans la clé secrète) et aucune fonction n'est appelable en anonyme.
-- On retire en plus les droits de table aux rôles anon et authenticated : si un jour la RLS était coupée par erreur sur une table,
-- elle resterait fermée. Le site passe par la clé secrète (service_role), qui n'est pas touchée.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
