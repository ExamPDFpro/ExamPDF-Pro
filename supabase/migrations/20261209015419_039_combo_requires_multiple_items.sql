-- Recovered from production Supabase migration history.
-- version: 20261209015419
-- name: 039_combo_requires_multiple_items

do $$declare v text;begin
 select pg_get_functiondef('public.store_card(public.pdf_products)'::regprocedure) into v;
 v:=replace(v,'cardinality(p.combo_items)>0','cardinality(p.combo_items)>=2');execute v;
 select pg_get_functiondef('public.product_detail(text)'::regprocedure) into v;
 v:=replace(v,'cardinality(p.combo_items)>0','cardinality(p.combo_items)>=2');execute v;
end$$;
