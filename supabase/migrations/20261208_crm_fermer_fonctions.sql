-- Base « Shlomo CRM » (projet Supabase séparé, ref puzgckfkctqgbzwmquje), PAS la base du site. Appliquée le 8 déc. 2026.
-- Les fonctions de déclencheur d'Atomic CRM n'ont pas à être appelables depuis l'API ; is_admin() reste lisible
-- par un utilisateur connecté, car les règles d'accès (RLS) s'en servent.
revoke execute on function public.cleanup_note_attachments() from public, anon, authenticated;
revoke execute on function public.handle_contact_note_created_or_updated() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_update_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
