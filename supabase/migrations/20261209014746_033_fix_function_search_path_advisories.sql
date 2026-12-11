-- Recovered from production Supabase migration history.
-- version: 20261209014746
-- name: 033_fix_function_search_path_advisories

alter function public.pdf_set_slug() set search_path=public;
alter function public.validate_settings() set search_path=public;
