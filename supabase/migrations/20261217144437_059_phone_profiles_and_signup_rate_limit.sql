-- ExamPDF Pro: store phone identifiers on profiles and protect public no-confirmation registration with rate limiting.
alter table public.profiles
  add column if not exists phone text;

create unique index if not exists profiles_phone_unique_idx
  on public.profiles (phone)
  where phone is not null;

create table if not exists public.auth_registration_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  identifier_hash text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists auth_registration_attempts_ip_time_idx
  on public.auth_registration_attempts (ip_hash, attempted_at desc);

alter table public.auth_registration_attempts enable row level security;
revoke all on public.auth_registration_attempts from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  insert into public.profiles(id, email, phone)
  values (new.id, new.email, new.phone)
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        phone = coalesce(excluded.phone, public.profiles.phone);
  return new;
end;
$function$;

create table if not exists public.auth_recovery_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  identifier_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists auth_recovery_attempts_ip_time_idx
  on public.auth_recovery_attempts (ip_hash, attempted_at desc);
alter table public.auth_recovery_attempts enable row level security;
revoke all on public.auth_recovery_attempts from anon, authenticated;

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_reset_tokens_user_created_idx
  on public.password_reset_tokens (user_id, created_at desc);
alter table public.password_reset_tokens enable row level security;
revoke all on public.password_reset_tokens from anon, authenticated;
