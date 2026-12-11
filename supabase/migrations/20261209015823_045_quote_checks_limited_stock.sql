-- Recovered from production Supabase migration history.
-- version: 20261209015823
-- name: 045_quote_checks_limited_stock

do $$declare v text;begin
 select pg_get_functiondef('public.quote_order(uuid[],text,text)'::regprocedure) into v;
 v:=replace(v,'where p.product_type=''pdf''','where (p.stock_mode=''limited'' and coalesce(p.stock_qty,0)<=0) or p.product_type=''pdf''');
 execute v;
end$$;
