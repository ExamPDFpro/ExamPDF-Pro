-- Recovered from production Supabase migration history.
-- version: 20261209015403
-- name: 037_restore_stock_on_refund

create or replace function public.admin_refund_order(p_order_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
 if not(public.is_admin()or public.has_perm('refunds','edit'))then raise exception 'not allowed';end if;
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null or o.status<>'approved'then raise exception 'only approved orders can be refunded';end if;
 update public.orders set status='refunded',refunded_at=now(),commission_status=case when commission_status='earned'then 'cancelled'else commission_status end where id=p_order_id;
 delete from public.purchases where order_id=p_order_id;
 if not o.is_test then
  update public.pdf_products set stock_qty=coalesce(stock_qty,0)+1 where stock_mode='limited'and id in(select product_id from public.order_items where order_id=p_order_id);
 end if;
end $$;
