create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$'),
  status text not null default 'active' check (status in ('active','unsubscribed')),
  source text not null default 'footer',
  created_at timestamptz not null default now()
);
create unique index if not exists newsletter_subscribers_email_lower_uidx on public.newsletter_subscribers (lower(email));
alter table public.newsletter_subscribers enable row level security;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on public.newsletter_subscribers to authenticated;
create policy "newsletter public subscribe" on public.newsletter_subscribers for insert to anon, authenticated
with check (status='active' and source='footer' and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$');
create policy "newsletter admin read" on public.newsletter_subscribers for select to authenticated using (has_perm('notifications','view'));
create policy "newsletter admin update" on public.newsletter_subscribers for update to authenticated using (has_perm('notifications','edit')) with check (has_perm('notifications','edit'));
create policy "newsletter admin delete" on public.newsletter_subscribers for delete to authenticated using (has_perm('notifications','delete'));
