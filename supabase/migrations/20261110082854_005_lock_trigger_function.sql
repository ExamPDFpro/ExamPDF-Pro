-- Recovered from production Supabase migration history.
-- version: 20261110082854
-- name: 005_lock_trigger_function

revoke execute on function public.handle_new_user() from public, anon, authenticated;
