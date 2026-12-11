-- Recovered from production Supabase migration history.
-- version: 20261209015424
-- name: 040_quote_combo_minimum_items

do $$declare v text;begin
 select pg_get_functiondef('public.quote_order(uuid[],text,text)'::regprocedure) into v;
 v:=replace(v,'cardinality(p.combo_items)=0','cardinality(p.combo_items)<2');execute v;
end$$;
