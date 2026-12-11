-- Recovered from production Supabase migration history.
-- version: 20261111094104
-- name: 008_admin_purchase_controls

drop policy if exists "admin updates purchases" on public.purchases;
create policy "admin updates purchases" on public.purchases for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- admins can read every order item / purchase for reports
drop policy if exists "admin reads all download logs" on public.download_logs;
-- (download_logs already has "admin reads download logs")
