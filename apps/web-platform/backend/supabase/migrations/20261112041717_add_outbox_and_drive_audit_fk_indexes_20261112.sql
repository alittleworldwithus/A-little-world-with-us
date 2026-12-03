-- Restore the migration file recorded in the production Supabase migration history.
-- These indexes cover the foreign-key lookup paths for the emergency email outbox
-- and the Drive media access audit log. Safe to re-run.
begin;
create index if not exists safety_email_outbox_contact_id_idx
  on public.safety_email_outbox (contact_id);
create index if not exists drive_media_access_audit_user_id_idx
  on public.drive_media_access_audit (user_id);
commit;
