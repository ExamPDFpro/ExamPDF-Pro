-- Recovered from production Supabase migration history.
-- version: 20261209015323
-- name: 036_exclude_test_affiliate_commission

create or replace function public.admin_decide_payment(p_payment_id uuid,p_approve boolean) returns void language plpgsql security definer set search_path=public as $$
declare v_order uuid;v_user uuid;o public.orders%rowtype;was_approved boolean;
begin
 if not(public.is_admin()or public.has_perm('payments','edit'))then raise exception 'not allowed';end if;
 select order_id,user_id into v_order,v_user from public.payments where id=p_payment_id for update;
 if v_order is null then raise exception 'payment not found';end if;
 select * into o from public.orders where id=v_order for update;
 if o.status in('refunded','cancelled')then raise exception 'order is %',o.status;end if;
 was_approved:=o.status='approved';
 update public.payments set status=case when p_approve then 'approved'else 'rejected'end,reviewed_by=auth.uid(),reviewed_at=now()where id=p_payment_id;
 update public.orders set status=case when p_approve then 'approved'else 'rejected'end where id=v_order;
 if p_approve and not was_approved then perform public.grant_order_access(v_order,v_user);
  if not o.is_test and o.affiliate_id is not null and o.commission_status='none'and coalesce(o.commission_pct,0)>0 then update public.orders set commission_amount=round(o.total*o.commission_pct/100,2),commission_status='earned'where id=v_order;end if;
 end if;
end $$;
create or replace function public.gateway_confirm_payment(p_provider text,p_event_id text,p_order uuid,p_txn text,p_amount numeric,p_signature_ok boolean) returns text language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;pay public.payments%rowtype;r text;
begin
 insert into public.payment_gateway_events(provider,event_id,order_id,transaction_id,amount,signature_ok)values(p_provider,p_event_id,p_order,p_txn,p_amount,coalesce(p_signature_ok,false))on conflict(provider,event_id)do nothing;
 if not found then return 'duplicate_event';end if;
 <<blk>> begin
  if not coalesce(p_signature_ok,false)then r:='bad_signature';exit blk;end if;
  select * into o from public.orders where id=p_order for update;if o.id is null then r:='order_not_found';exit blk;end if;
  if o.status in('refunded','cancelled')then r:='order_closed';exit blk;end if;
  if o.status='approved'then r:='already_approved';exit blk;end if;
  if p_amount is distinct from o.total then r:='amount_mismatch';exit blk;end if;
  select * into pay from public.payments where order_id=p_order for update;if pay.id is null then r:='payment_not_found';exit blk;end if;
  if exists(select 1 from public.payments where gateway_provider=p_provider and transaction_id=p_txn and id<>pay.id)then r:='txn_reused';exit blk;end if;
  update public.payments set status='approved',method='gateway',gateway_provider=p_provider,transaction_id=p_txn,gateway_status='paid',amount_paid=p_amount,paid_at=now(),reviewed_at=now()where id=pay.id;
  update public.orders set status='approved'where id=p_order;
  perform public.grant_order_access(p_order,o.user_id);
  if not o.is_test and o.affiliate_id is not null and o.commission_status='none'and coalesce(o.commission_pct,0)>0 then update public.orders set commission_amount=round(o.total*o.commission_pct/100,2),commission_status='earned'where id=p_order;end if;
  r:='approved';
 end;
 update public.payment_gateway_events set result=r where provider=p_provider and event_id=p_event_id;
 return r;
end $$;
