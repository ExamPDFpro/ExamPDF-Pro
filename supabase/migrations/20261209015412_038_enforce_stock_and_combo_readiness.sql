-- Recovered from production Supabase migration history.
-- version: 20261209015412
-- name: 038_enforce_stock_and_combo_readiness

create or replace function public.guard_order_item_file() returns trigger language plpgsql set search_path=public as $$
declare p public.pdf_products%rowtype;
begin
 select * into p from public.pdf_products where id=new.product_id;
 if p.id is null then raise exception 'Product not found';end if;
 if p.stock_mode='limited' and coalesce(p.stock_qty,0)<=0 then raise exception 'This product is out of stock.';end if;
 if p.product_type='pdf' and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id)then
  raise exception 'This PDF is not ready for purchase yet. Please try again after the file is uploaded.';
 end if;
 if p.product_type='combo'then
  if cardinality(p.combo_items)<2 then raise exception 'This combo needs at least two PDF items.';end if;
  if exists(select 1 from unnest(p.combo_items)ci(id)where not exists(select 1 from public.pdf_secure_files f where f.product_id=ci.id))then
   raise exception 'One or more PDFs in this combo are not ready yet.';
  end if;
 end if;
 return new;
end $$;
