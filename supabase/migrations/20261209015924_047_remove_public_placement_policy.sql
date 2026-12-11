-- Recovered from production Supabase migration history.
-- version: 20261209015924
-- name: 047_remove_public_placement_policy

drop policy if exists "public visible placements" on public.product_placements;
