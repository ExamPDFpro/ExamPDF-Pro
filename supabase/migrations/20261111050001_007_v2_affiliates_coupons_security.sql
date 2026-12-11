-- Recovered from production Supabase migration history.
-- version: 20261111050001
-- name: 007_v2_affiliates_coupons_security

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','subadmin','admin'));
create or replace function public.mfa_ok() returns boolean language sql stable security definer set search_path=public,auth as $$
 select not exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified') or coalesce(auth.jwt()->>'aal','aal1')='aal2';
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_disabled=false) and public.mfa_ok();
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','subadmin') and p.is_disabled=false) and public.mfa_ok();
$$;

alter table public.pdf_products add column if not exists slug text, add column if not exists title_bn text, add column if not exists title_hi text,
 add column if not exists description_bn text, add column if not exists description_hi text,
 add column if not exists discount_pct numeric(5,2) check (discount_pct is null or (discount_pct>=0 and discount_pct<=100)), add column if not exists deleted_at timestamptz;
alter table public.exam_categories add column if not exists name_bn text, add column if not exists name_hi text;
create or replace function public.pdf_set_slug() returns trigger language plpgsql as $$
begin
 if new.slug is null or length(trim(new.slug))=0 then
  new.slug := coalesce(nullif(trim(both '-' from lower(regexp_replace(coalesce(new.title,''),'[^a-zA-Z0-9]+','-','g'))),''),'pdf') || '-' || substr(replace(new.id::text,'-',''),1,6);
 end if; return new; end $$;
drop trigger if exists pdf_slug_trg on public.pdf_products;
create trigger pdf_slug_trg before insert or update on public.pdf_products for each row execute function public.pdf_set_slug();
update public.pdf_products set title=title where slug is null;
create unique index if not exists pdf_products_slug_key on public.pdf_products(slug);
create or replace function public.pdf_soft_delete() returns trigger language plpgsql security definer set search_path=public as $$
begin update public.pdf_products set deleted_at=now(), is_active=false, is_published=false where id=old.id; return null; end $$;
drop trigger if exists pdf_soft_delete_trg on public.pdf_products;
create trigger pdf_soft_delete_trg before delete on public.pdf_products for each row execute function public.pdf_soft_delete();
drop policy if exists "public published products" on public.pdf_products;
create policy "public published products" on public.pdf_products for select using ((is_published=true and is_active=true and deleted_at is null) or public.is_admin());

create table if not exists public.affiliates (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 name text not null check (char_length(name) between 1 and 80), email text not null check (char_length(email) between 3 and 120),
 phone text check (phone is null or char_length(phone)<=30), platform text check (platform is null or char_length(platform)<=30), channel_url text check (channel_url is null or char_length(channel_url)<=300),
 status text not null default 'applied' check (status in ('applied','active','disabled','rejected')),
 commission_pct numeric(5,2) not null default 0 check (commission_pct between 0 and 100), notes text, created_at timestamptz not null default now());
create unique index if not exists affiliates_email_key on public.affiliates(lower(email));
create table if not exists public.affiliate_links (
 id uuid primary key default gen_random_uuid(), affiliate_id uuid not null references public.affiliates(id) on delete cascade,
 slug text not null unique check (slug ~ '^[a-z0-9_-]{3,40}$'), product_id uuid references public.pdf_products(id) on delete cascade,
 is_active boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.affiliate_clicks (
 id bigint generated always as identity primary key, link_id uuid references public.affiliate_links(id) on delete cascade,
 affiliate_id uuid references public.affiliates(id) on delete cascade, product_id uuid, session_id text, created_at timestamptz not null default now());
create index if not exists affiliate_clicks_aff on public.affiliate_clicks(affiliate_id, created_at);
create table if not exists public.coupons (
 id uuid primary key default gen_random_uuid(), code text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
 kind text not null check (kind in ('percent','flat')), value numeric(10,2) not null check (value>0),
 expires_at timestamptz, max_uses int check (max_uses is null or max_uses>0), max_uses_per_user int check (max_uses_per_user is null or max_uses_per_user>0),
 product_ids uuid[], min_order numeric(10,2) check (min_order is null or min_order>=0), is_active boolean not null default true,
 affiliate_id uuid references public.affiliates(id) on delete set null, created_at timestamptz not null default now(),
 check (kind<>'percent' or value<=100));
alter table public.orders add column if not exists subtotal numeric(10,2), add column if not exists discount_total numeric(10,2) not null default 0,
 add column if not exists coupon_id uuid references public.coupons(id) on delete set null, add column if not exists coupon_code text,
 add column if not exists affiliate_id uuid references public.affiliates(id) on delete set null, add column if not exists affiliate_link_id uuid references public.affiliate_links(id) on delete set null,
 add column if not exists commission_pct numeric(5,2), add column if not exists commission_amount numeric(10,2) not null default 0,
 add column if not exists commission_status text not null default 'none', add column if not exists refunded_at timestamptz;
alter table public.orders drop constraint if exists orders_commission_status_check;
alter table public.orders add constraint orders_commission_status_check check (commission_status in ('none','earned','cancelled'));
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('awaiting_payment','payment_submitted','approved','rejected','cancelled','refunded'));
create table if not exists public.coupon_redemptions (
 id uuid primary key default gen_random_uuid(), coupon_id uuid not null references public.coupons(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, order_id uuid not null unique references public.orders(id) on delete cascade,
 discount numeric(10,2) not null, created_at timestamptz not null default now());
create table if not exists public.affiliate_payouts (
 id uuid primary key default gen_random_uuid(), affiliate_id uuid not null references public.affiliates(id) on delete cascade,
 amount numeric(10,2) not null check (amount>0), method text, reference text, note text, paid_at timestamptz not null default now(), created_by uuid);
create table if not exists public.activity_log (
 id bigint generated always as identity primary key, actor_id uuid, actor_email text, action text not null, entity text not null, entity_id text, details jsonb, created_at timestamptz not null default now());
create index if not exists activity_log_created on public.activity_log(created_at desc);
create table if not exists public.rate_events (id bigint generated always as identity primary key, user_id uuid, kind text not null, created_at timestamptz not null default now());
create index if not exists rate_events_k on public.rate_events(user_id, kind, created_at);
create table if not exists public.social_clicks (id bigint generated always as identity primary key, platform text not null, created_at timestamptz not null default now());
create table if not exists public.share_events (id bigint generated always as identity primary key, product_id uuid references public.pdf_products(id) on delete cascade, channel text, created_at timestamptz not null default now());
alter table public.purchases add column if not exists download_count int not null default 0, add column if not exists download_limit int not null default 5;
alter table public.download_logs add column if not exists ip text, add column if not exists user_agent text;
insert into public.website_settings(key,value) values ('security','{"download_limit":5,"watermark":false}'::jsonb) on conflict (key) do nothing;

alter table public.affiliates enable row level security; alter table public.affiliate_links enable row level security;
alter table public.affiliate_clicks enable row level security; alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security; alter table public.affiliate_payouts enable row level security;
alter table public.activity_log enable row level security; alter table public.rate_events enable row level security;
alter table public.social_clicks enable row level security; alter table public.share_events enable row level security;
create policy "staff manage affiliates" on public.affiliates for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage affiliate links" on public.affiliate_links for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff read clicks" on public.affiliate_clicks for select to authenticated using (public.is_staff());
create policy "staff manage payouts" on public.affiliate_payouts for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "admin manage coupons" on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read redemptions" on public.coupon_redemptions for select to authenticated using (public.is_admin());
create policy "admin read activity" on public.activity_log for select to authenticated using (public.is_admin());
create policy "admin read social clicks" on public.social_clicks for select to authenticated using (public.is_admin());
create policy "admin read share events" on public.share_events for select to authenticated using (public.is_admin());

create or replace function public.validate_settings() returns trigger language plpgsql as $$
declare v jsonb; it jsonb;
begin
 for v in select jsonb_path_query(new.value,'strict $.**') loop
  if jsonb_typeof(v)='string' and (v #>> '{}') ~* '^\s*(javascript|data|vbscript):' then raise exception 'unsafe link rejected'; end if;
 end loop;
 if new.key='social' then
  for v in select value from jsonb_each(new.value) loop
   if jsonb_typeof(v)='string' and length(v #>> '{}')>0 and (v #>> '{}') !~* '^https?://' then raise exception 'social links must start with http:// or https://'; end if;
  end loop;
 elsif new.key in ('social_links','pages') and jsonb_typeof(new.value->'items')='array' then
  for it in select * from jsonb_array_elements(new.value->'items') loop
   if length(coalesce(it->>'url',''))>0 and (it->>'url') !~* '^https?://' then raise exception 'links must start with http:// or https://'; end if;
  end loop;
 end if;
 return new;
end $$;
drop trigger if exists website_settings_validate on public.website_settings;
create trigger website_settings_validate before insert or update on public.website_settings for each row execute function public.validate_settings();

create or replace function public.log_activity() returns trigger language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid(); v_email text; v_new jsonb; v_old jsonb; v_det jsonb; v_id text;
begin
 if v_actor is null or not public.is_staff() then return coalesce(new,old); end if;
 select email into v_email from public.profiles where id=v_actor;
 if TG_OP='DELETE' then v_old:=to_jsonb(old); v_id:=coalesce(v_old->>'id',v_old->>'key'); v_det:=jsonb_build_object('old',v_old);
 elsif TG_OP='INSERT' then v_new:=to_jsonb(new); v_id:=coalesce(v_new->>'id',v_new->>'key'); v_det:=jsonb_build_object('new',v_new);
 else v_new:=to_jsonb(new); v_old:=to_jsonb(old); v_id:=coalesce(v_new->>'id',v_new->>'key');
  select coalesce(jsonb_object_agg(n.key,jsonb_build_object('from',v_old->n.key,'to',n.value)),'{}'::jsonb) into v_det from jsonb_each(v_new) n where v_old->n.key is distinct from n.value;
  if v_det='{}'::jsonb then return new; end if;
 end if;
 insert into public.activity_log(actor_id,actor_email,action,entity,entity_id,details) values(v_actor,v_email,TG_OP,TG_TABLE_NAME,v_id,v_det);
 return coalesce(new,old);
end $$;
do $$ declare t text; begin
 foreach t in array array['pdf_products','exam_categories','website_settings','orders','payments','coupons','affiliates','affiliate_links','affiliate_payouts','profiles','reviews'] loop
  execute format('drop trigger if exists log_activity_trg on public.%I',t);
  execute format('create trigger log_activity_trg after insert or update or delete on public.%I for each row execute function public.log_activity()',t);
 end loop; end $$;

create or replace function public.check_rate(p_kind text, p_max int, p_window interval) returns void language plpgsql security definer set search_path=public as $$
declare n int;
begin
 select count(*) into n from public.rate_events where user_id is not distinct from auth.uid() and kind=p_kind and created_at>now()-p_window;
 if n>=p_max then raise exception 'rate_limited'; end if;
 insert into public.rate_events(user_id,kind) values(auth.uid(),p_kind);
 if random()<0.02 then delete from public.rate_events where created_at<now()-interval '2 days'; end if;
end $$;
revoke all on function public.check_rate(text,int,interval) from public,anon,authenticated;

create or replace function public.compute_quote(p_user uuid, p_ids uuid[], p_coupon text, p_ref text) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_items jsonb; v_sub numeric(10,2); v_disc numeric(10,2):=0; v_cp public.coupons%rowtype; v_code text:=upper(trim(coalesce(p_coupon,'')));
 v_aff uuid; v_link uuid; v_pct numeric; v_self boolean:=false; v_elig numeric(10,2); v_email text; v_uses int; v_uu int;
 v_lnk public.affiliate_links%rowtype; v_af public.affiliates%rowtype; v_ids uuid[];
begin
 select email into v_email from auth.users where id=p_user;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'price',p.selling_price)),'[]'::jsonb), coalesce(sum(p.selling_price),0) into v_items,v_sub
  from public.pdf_products p where p.id=any(p_ids) and p.is_published and p.is_active and p.deleted_at is null
   and not exists(select 1 from public.purchases pu where pu.user_id=p_user and pu.product_id=p.id);
 if jsonb_array_length(v_items)=0 then return jsonb_build_object('ok',false,'error','no_items'); end if;
 select array_agg((x->>'id')::uuid) into v_ids from jsonb_array_elements(v_items) x;
 if v_code<>'' then
  select * into v_cp from public.coupons c where c.code=v_code;
  if not found or not v_cp.is_active or (v_cp.expires_at is not null and v_cp.expires_at<now()) then return jsonb_build_object('ok',false,'error','invalid_coupon'); end if;
  if v_cp.affiliate_id is not null and not exists(select 1 from public.affiliates a where a.id=v_cp.affiliate_id and a.status='active') then return jsonb_build_object('ok',false,'error','invalid_coupon'); end if;
  select count(*) into v_uses from public.coupon_redemptions r join public.orders o on o.id=r.order_id where r.coupon_id=v_cp.id and o.status in ('awaiting_payment','payment_submitted','approved');
  if v_cp.max_uses is not null and v_uses>=v_cp.max_uses then return jsonb_build_object('ok',false,'error','coupon_exhausted'); end if;
  select count(*) into v_uu from public.coupon_redemptions r join public.orders o on o.id=r.order_id where r.coupon_id=v_cp.id and r.user_id=p_user and o.status in ('awaiting_payment','payment_submitted','approved');
  if v_cp.max_uses_per_user is not null and v_uu>=v_cp.max_uses_per_user then return jsonb_build_object('ok',false,'error','coupon_user_limit'); end if;
  if v_cp.min_order is not null and v_sub<v_cp.min_order then return jsonb_build_object('ok',false,'error','coupon_min_order','min_order',v_cp.min_order); end if;
  if v_cp.product_ids is null or cardinality(v_cp.product_ids)=0 then v_elig:=v_sub;
  else select coalesce(sum((x->>'price')::numeric),0) into v_elig from jsonb_array_elements(v_items) x where (x->>'id')::uuid=any(v_cp.product_ids); end if;
  if v_elig<=0 then return jsonb_build_object('ok',false,'error','coupon_not_applicable'); end if;
  v_disc:=case when v_cp.kind='percent' then round(v_elig*v_cp.value/100,2) else least(v_cp.value,v_elig) end;
  v_disc:=least(v_disc,v_sub); v_aff:=v_cp.affiliate_id;
 end if;
 if v_aff is null and coalesce(p_ref,'')<>'' then
  select * into v_lnk from public.affiliate_links l where l.slug=lower(trim(p_ref)) and l.is_active;
  if found and (v_lnk.product_id is null or v_lnk.product_id=any(v_ids)) then
   select * into v_af from public.affiliates a where a.id=v_lnk.affiliate_id and a.status='active';
   if found then v_aff:=v_af.id; v_link:=v_lnk.id; end if;
  end if;
 end if;
 if v_aff is not null then
  select * into v_af from public.affiliates where id=v_aff; v_pct:=v_af.commission_pct;
  if (v_af.user_id is not null and v_af.user_id=p_user) or lower(v_af.email)=lower(coalesce(v_email,'')) then v_self:=true; v_aff:=null; v_link:=null; v_pct:=null; end if;
 end if;
 return jsonb_build_object('ok',true,'items',v_items,'subtotal',v_sub,'discount',v_disc,'total',v_sub-v_disc,
  'coupon_id',case when v_code<>'' then v_cp.id end,'coupon_code',case when v_code<>'' then v_cp.code end,
  'affiliate_id',v_aff,'link_id',v_link,'commission_pct',v_pct,'self_blocked',v_self);
end $$;
revoke all on function public.compute_quote(uuid,uuid[],text,text) from public,anon,authenticated;
grant execute on function public.compute_quote(uuid,uuid[],text,text) to service_role;

create or replace function public.quote_order(p_product_ids uuid[], p_coupon text default null, p_ref text default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare q jsonb;
begin
 if auth.uid() is null then raise exception 'login required'; end if;
 perform public.check_rate('quote',40,interval '10 minutes');
 q:=public.compute_quote(auth.uid(),p_product_ids,p_coupon,p_ref);
 return q - 'affiliate_id' - 'link_id' - 'commission_pct' - 'coupon_id' - 'self_blocked';
end $$;
revoke all on function public.quote_order(uuid[],text,text) from public,anon;
grant execute on function public.quote_order(uuid[],text,text) to authenticated;

create or replace function public.create_order_from_quote(p_user uuid, p_ids uuid[], p_coupon text, p_ref text) returns jsonb language plpgsql security definer set search_path=public as $$
declare q jsonb; v_order uuid; it jsonb;
begin
 q:=public.compute_quote(p_user,p_ids,p_coupon,p_ref);
 if not (q->>'ok')::boolean then return q; end if;
 insert into public.orders(user_id,total,status,subtotal,discount_total,coupon_id,coupon_code,affiliate_id,affiliate_link_id,commission_pct)
 values(p_user,(q->>'total')::numeric,'awaiting_payment',(q->>'subtotal')::numeric,(q->>'discount')::numeric,nullif(q->>'coupon_id','')::uuid,q->>'coupon_code',nullif(q->>'affiliate_id','')::uuid,nullif(q->>'link_id','')::uuid,nullif(q->>'commission_pct','')::numeric) returning id into v_order;
 for it in select * from jsonb_array_elements(q->'items') loop
  insert into public.order_items(order_id,product_id,unit_price) values(v_order,(it->>'id')::uuid,(it->>'price')::numeric);
 end loop;
 if nullif(q->>'coupon_id','') is not null then
  insert into public.coupon_redemptions(coupon_id,user_id,order_id,discount) values((q->>'coupon_id')::uuid,p_user,v_order,(q->>'discount')::numeric);
 end if;
 return q || jsonb_build_object('order_id',v_order);
end $$;
revoke all on function public.create_order_from_quote(uuid,uuid[],text,text) from public,anon,authenticated;
grant execute on function public.create_order_from_quote(uuid,uuid[],text,text) to service_role;

create or replace function public.admin_decide_payment(p_payment_id uuid, p_approve boolean) returns void language plpgsql security definer set search_path=public as $$
declare v_order uuid; v_user uuid; o public.orders%rowtype; v_limit int;
begin
 if not public.is_admin() then raise exception 'not allowed'; end if;
 select order_id,user_id into v_order,v_user from public.payments where id=p_payment_id for update;
 if v_order is null then raise exception 'payment not found'; end if;
 select * into o from public.orders where id=v_order for update;
 if o.status in ('refunded','cancelled') then raise exception 'order is %',o.status; end if;
 update public.payments set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=now() where id=p_payment_id;
 update public.orders set status=case when p_approve then 'approved' else 'rejected' end where id=v_order;
 if p_approve then
  select coalesce((select (value->>'download_limit')::int from public.website_settings where key='security'),5) into v_limit;
  insert into public.purchases(user_id,product_id,order_id,download_limit) select v_user,product_id,v_order,v_limit from public.order_items where order_id=v_order on conflict (user_id,product_id) do nothing;
  if o.affiliate_id is not null and o.commission_status='none' and coalesce(o.commission_pct,0)>0 then
   update public.orders set commission_amount=round(o.total*o.commission_pct/100,2),commission_status='earned' where id=v_order;
  end if;
 end if;
end $$;
revoke all on function public.admin_decide_payment(uuid,boolean) from public,anon;
grant execute on function public.admin_decide_payment(uuid,boolean) to authenticated;

create or replace function public.admin_refund_order(p_order_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
 if not public.is_admin() then raise exception 'not allowed'; end if;
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null or o.status<>'approved' then raise exception 'only approved orders can be refunded'; end if;
 update public.orders set status='refunded',refunded_at=now(),commission_status=case when commission_status='earned' then 'cancelled' else commission_status end where id=p_order_id;
 delete from public.purchases where order_id=p_order_id;
end $$;
revoke all on function public.admin_refund_order(uuid) from public,anon;
grant execute on function public.admin_refund_order(uuid) to authenticated;

create or replace function public.consume_download(p_user uuid, p_product uuid, p_ip text, p_ua text) returns jsonb language plpgsql security definer set search_path=public as $$
declare pu public.purchases%rowtype; n int;
begin
 select * into pu from public.purchases where user_id=p_user and product_id=p_product for update;
 if pu.id is null then return jsonb_build_object('ok',false,'error','not_purchased'); end if;
 if not exists(select 1 from public.orders o where o.id=pu.order_id and o.status='approved') then return jsonb_build_object('ok',false,'error','not_purchased'); end if;
 select count(*) into n from public.download_logs where user_id=p_user and created_at>now()-interval '1 hour';
 if n>=20 then return jsonb_build_object('ok',false,'error','rate_limited'); end if;
 if pu.download_count>=pu.download_limit then return jsonb_build_object('ok',false,'error','limit_reached','limit',pu.download_limit); end if;
 update public.purchases set download_count=download_count+1 where id=pu.id;
 insert into public.download_logs(user_id,product_id,ip,user_agent) values(p_user,p_product,left(p_ip,60),left(p_ua,200));
 return jsonb_build_object('ok',true,'remaining',pu.download_limit-pu.download_count-1,'purchase_id',pu.id);
end $$;
revoke all on function public.consume_download(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.consume_download(uuid,uuid,text,text) to service_role;

create or replace function public.admin_set_role(p_email text, p_role text) returns void language plpgsql security definer set search_path=public as $$
declare t uuid;
begin
 if not public.is_admin() then raise exception 'not allowed'; end if;
 if p_role not in ('customer','subadmin','admin') then raise exception 'bad role'; end if;
 select id into t from public.profiles where lower(email)=lower(trim(p_email));
 if t is null then raise exception 'user not found - they must sign up first'; end if;
 if t=auth.uid() then raise exception 'you cannot change your own role'; end if;
 update public.profiles set role=p_role where id=t;
end $$;
revoke all on function public.admin_set_role(text,text) from public,anon;
grant execute on function public.admin_set_role(text,text) to authenticated;

create or replace function public.apply_affiliate(p_name text, p_email text, p_phone text, p_platform text, p_channel_url text) returns void language plpgsql security definer set search_path=public as $$
begin
 if char_length(trim(coalesce(p_name,''))) not between 1 and 80 then raise exception 'invalid name'; end if;
 if coalesce(p_email,'') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email)>120 then raise exception 'invalid email'; end if;
 if coalesce(p_channel_url,'')<>'' and p_channel_url !~* '^https?://' then raise exception 'channel link must start with http:// or https://'; end if;
 if (select count(*) from public.affiliates where created_at>now()-interval '1 hour')>=30 then raise exception 'rate_limited'; end if;
 insert into public.affiliates(name,email,phone,platform,channel_url,status,commission_pct) values(trim(p_name),lower(trim(p_email)),left(p_phone,30),left(p_platform,30),left(p_channel_url,300),'applied',0);
exception when unique_violation then raise exception 'already_applied';
end $$;
create or replace function public.track_affiliate_click(p_slug text, p_session text, p_product uuid default null) returns boolean language plpgsql security definer set search_path=public as $$
declare l public.affiliate_links%rowtype;
begin
 select al.* into l from public.affiliate_links al join public.affiliates a on a.id=al.affiliate_id and a.status='active' where al.slug=lower(trim(coalesce(p_slug,''))) and al.is_active;
 if l.id is null then return false; end if;
 if coalesce(p_session,'')<>'' and exists(select 1 from public.affiliate_clicks c where c.link_id=l.id and c.session_id=left(p_session,64) and c.created_at>now()-interval '30 minutes') then return true; end if;
 insert into public.affiliate_clicks(link_id,affiliate_id,product_id,session_id) values(l.id,l.affiliate_id,coalesce(l.product_id,p_product),left(p_session,64));
 return true;
end $$;
create or replace function public.track_social_click(p_platform text) returns void language sql security definer set search_path=public as $$
 insert into public.social_clicks(platform) select lower(left(p_platform,20)) where p_platform ~ '^[A-Za-z0-9_-]{1,20}$';
$$;
create or replace function public.track_share(p_product_id uuid, p_channel text) returns void language sql security definer set search_path=public as $$
 insert into public.share_events(product_id,channel) select p.id,left(coalesce(p_channel,'link'),20) from public.pdf_products p where p.id=p_product_id and p.is_published and p.is_active;
$$;
grant execute on function public.apply_affiliate(text,text,text,text,text), public.track_affiliate_click(text,text,uuid), public.track_social_click(text), public.track_share(uuid,text) to anon, authenticated;

create or replace function public.affiliate_stats() returns table(affiliate_id uuid, name text, email text, status text, commission_pct numeric, clicks bigint, sales bigint, sales_amount numeric, commission_earned numeric, commission_cancelled numeric, commission_paid numeric, commission_pending numeric)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_staff() then raise exception 'not allowed'; end if;
 return query select a.id,a.name,a.email,a.status,a.commission_pct,
  (select count(*) from public.affiliate_clicks c where c.affiliate_id=a.id),
  (select count(*) from public.orders o where o.affiliate_id=a.id and o.status='approved'),
  (select coalesce(sum(o.total),0) from public.orders o where o.affiliate_id=a.id and o.status='approved'),
  e.earned, e.cancelled, pd.paid, e.earned-pd.paid
 from public.affiliates a
 cross join lateral (select coalesce(sum(o.commission_amount) filter (where o.commission_status='earned'),0) earned, coalesce(sum(o.commission_amount) filter (where o.commission_status='cancelled'),0) cancelled from public.orders o where o.affiliate_id=a.id) e
 cross join lateral (select coalesce(sum(p.amount),0) paid from public.affiliate_payouts p where p.affiliate_id=a.id) pd
 order by a.created_at desc;
end $$;
create or replace function public.affiliate_pdf_clicks() returns table(product_id uuid, title text, clicks bigint) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_staff() then raise exception 'not allowed'; end if;
 return query select p.id,p.title,count(c.id) from public.pdf_products p join public.affiliate_clicks c on c.product_id=p.id group by p.id,p.title order by 3 desc limit 20;
end $$;
create or replace function public.admin_reports() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'not allowed'; end if;
 return jsonb_build_object(
  'best_sellers',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) units,sum(oi.unit_price) revenue from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' join public.pdf_products p on p.id=oi.product_id group by p.id,p.title order by units desc limit 10) r),
  'direct',(select jsonb_build_object('orders',count(*),'amount',coalesce(sum(total),0)) from public.orders where status='approved' and affiliate_id is null),
  'affiliate',(select jsonb_build_object('orders',count(*),'amount',coalesce(sum(total),0),'commission',coalesce(sum(commission_amount) filter (where commission_status='earned'),0)) from public.orders where status='approved' and affiliate_id is not null),
  'coupons',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select c.code,count(o.id) uses,coalesce(sum(cr.discount) filter (where o.id is not null),0) total_discount from public.coupons c left join public.coupon_redemptions cr on cr.coupon_id=c.id left join public.orders o on o.id=cr.order_id and o.status='approved' group by c.code order by uses desc) r),
  'social',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select platform,count(*) clicks from public.social_clicks group by platform order by 2 desc) r),
  'shares',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) shares from public.share_events s join public.pdf_products p on p.id=s.product_id group by p.id,p.title order by 3 desc limit 10) r),
  'downloads',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) downloads from public.download_logs d join public.pdf_products p on p.id=d.product_id group by p.id,p.title order by 3 desc limit 10) r));
end $$;
revoke all on function public.affiliate_stats(), public.affiliate_pdf_clicks(), public.admin_reports() from public,anon;
grant execute on function public.affiliate_stats(), public.affiliate_pdf_clicks(), public.admin_reports() to authenticated;
revoke all on function public.log_activity(), public.pdf_soft_delete(), public.pdf_set_slug(), public.validate_settings() from public,anon,authenticated;
revoke all on function public.mfa_ok() from public,anon;
grant execute on function public.mfa_ok() to authenticated;
