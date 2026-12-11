-- Recovered from production Supabase migration history.
-- version: 20261209020225
-- name: 048_move_pg_trgm_to_extensions

alter extension pg_trgm set schema extensions;
