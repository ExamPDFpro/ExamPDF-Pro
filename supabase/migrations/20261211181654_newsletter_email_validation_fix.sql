alter table public.newsletter_subscribers drop constraint if exists newsletter_subscribers_email_check;
alter table public.newsletter_subscribers add constraint newsletter_subscribers_email_check check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$');
drop policy if exists "newsletter public subscribe" on public.newsletter_subscribers;
create policy "newsletter public subscribe" on public.newsletter_subscribers for insert to anon, authenticated
with check (status='active' and source='footer' and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$');
