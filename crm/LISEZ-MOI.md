# CRM interne de Shlomo

Version compilée d'Atomic CRM (https://github.com/marmelab/atomic-crm, licence MIT,
commit f11b8c3), réglée pour Shlomo : français, livres sterling, étapes et catégories
de Shlomo. Données : projet Supabase « Shlomo CRM » (puzgckfkctqgbzwmquje), séparé
de la base du site. config.js ne contient que l'adresse et la clé publique.

Pour reconstruire : cloner atomic-crm à ce commit, appliquer les réglages de
src/components/atomic-crm/root/defaultConfiguration.ts, ajouter <base href="/crm/">
dans index.html, puis `npx vite build --base=/crm/` et copier dist/ ici.
