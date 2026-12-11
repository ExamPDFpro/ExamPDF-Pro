-- Recovered from production Supabase migration history.
-- version: 20261209014512
-- name: 028_block_checkout_without_pdf_file

create or replace function public.guard_order_item_file() returns trigger language plpgsql set search_path=public as $$
declare p public.pdf_products%rowtype;
begin
 select * into p from public.pdf_products where id=new.product_id;
 if p.id is null then raise exception 'Product not found';end if;
 if p.product_type='pdf' and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id) then
  raise exception 'This PDF is not ready for purchase yet. Please try again after the file is uploaded.';
 end if;
 if p.product_type='combo' then
  if cardinality(p.combo_items)=0 then raise exception 'This combo has no PDF items yet.';end if;
  if exists(select 1 from unnest(p.combo_items) ci(id) where not exists(select 1 from public.pdf_secure_files f where f.product_id=ci.id)) then
   raise exception 'One or more PDFs in this combo are not ready yet.';
  end if;
 end if;
 return new;
end $$;
drop trigger if exists guard_order_item_file_trg on public.order_items;
create trigger guard_order_item_file_trg before insert or update of product_id on public.order_items for each row execute function public.guard_order_item_file();
revoke all on function public.guard_order_item_file() from public,anon,authenticated;
