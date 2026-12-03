-- Restore the migration file recorded in the production Supabase migration history.
-- Keep service-only outbox and audit tables inaccessible to anon/authenticated roles.
begin;
alter table public.safety_notification_outbox enable row level security;
alter table public.safety_email_outbox enable row level security;
alter table public.drive_media_access_audit enable row level security;

drop policy if exists safety_notification_outbox_service_only on public.safety_notification_outbox;
create policy safety_notification_outbox_service_only
  on public.safety_notification_outbox
  for all to anon, authenticated
  using (false) with check (false);

drop policy if exists safety_email_outbox_service_only on public.safety_email_outbox;
create policy safety_email_outbox_service_only
  on public.safety_email_outbox
  for all to anon, authenticated
  using (false) with check (false);

drop policy if exists drive_media_access_audit_service_only on public.drive_media_access_audit;
create policy drive_media_access_audit_service_only
  on public.drive_media_access_audit
  for all to anon, authenticated
  using (false) with check (false);
commit;
