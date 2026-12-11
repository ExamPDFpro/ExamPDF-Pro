-- Recovered from production Supabase migration history.
-- version: 20261209013945
-- name: 021_analytics_and_real_sales

alter table public.orders add column if not exists is_test boolean not null default false;
create table if not exists public.site_visits (
 id bigint generated always as identity primary key, visited_at timestamptz not null default now(),
 day date not null default ((now() at time zone 'Asia/Kolkata')::date),
 vid text not null check (vid ~ '^[A-Za-z0-9_-]{8,64}$'), sid text not null check (sid ~ '^[A-Za-z0-9_-]{8,64}$'),
 path text not null check (char_length(path)<=200), ref_type text not null default 'direct' check (ref_type in ('direct','search','social','internal','other')),
 ref_host text check (ref_host is null or char_length(ref_host)<=100), device text not null default 'desktop' check (device in ('mobile','tablet','desktop')),
 product_id uuid references public.pdf_products(id) on delete set null
);
create index if not exists site_visits_day_idx on public.site_visits(day);
create index if not exists site_visits_at_idx on public.site_visits(visited_at);
create index if not exists site_visits_product_idx on public.site_visits(product_id) where product_id is not null;
create index if not exists site_visits_vid_idx on public.site_visits(vid,visited_at);
create table if not exists public.site_stats_daily (
 day date primary key, views int not null default 0, visitors int not null default 0, sessions int not null default 0,
 mobile int not null default 0, tablet int not null default 0, desktop int not null default 0,
 ref_direct int not null default 0, ref_search int not null default 0, ref_social int not null default 0, ref_internal int not null default 0, ref_other int not null default 0
);
alter table public.site_visits enable row level security; alter table public.site_stats_daily enable row level security;
revoke all on public.site_visits,public.site_stats_daily from anon,authenticated;
create or replace function public.analytics_rollup() returns void language plpgsql security definer set search_path=public as $$
declare cutoff date := ((now() at time zone 'Asia/Kolkata')::date - 90);
begin
 insert into public.site_stats_daily(day,views,visitors,sessions,mobile,tablet,desktop,ref_direct,ref_search,ref_social,ref_internal,ref_other)
 select day,count(*),count(distinct vid),count(distinct sid),count(*) filter(where device='mobile'),count(*) filter(where device='tablet'),count(*) filter(where device='desktop'),
 count(*) filter(where ref_type='direct'),count(*) filter(where ref_type='search'),count(*) filter(where ref_type='social'),count(*) filter(where ref_type='internal'),count(*) filter(where ref_type='other')
 from public.site_visits where day<cutoff group by day on conflict(day) do update set views=excluded.views,visitors=excluded.visitors,sessions=excluded.sessions,mobile=excluded.mobile,tablet=excluded.tablet,desktop=excluded.desktop,ref_direct=excluded.ref_direct,ref_search=excluded.ref_search,ref_social=excluded.ref_social,ref_internal=excluded.ref_internal,ref_other=excluded.ref_other;
 delete from public.site_visits where day<cutoff;
end $$;
revoke all on function public.analytics_rollup() from public,anon,authenticated;
create or replace function public.track_visit(p_vid text,p_sid text,p_path text,p_ref text default null,p_device text default 'desktop',p_product uuid default null) returns boolean language plpgsql security definer set search_path=public as $$
declare pth text; rh text; rt text; dv text; pid uuid:=p_product;
begin
 if coalesce(p_vid,'') !~ '^[A-Za-z0-9_-]{8,64}$' or coalesce(p_sid,'') !~ '^[A-Za-z0-9_-]{8,64}$' then return false; end if;
 pth:=left(split_part(split_part(coalesce(p_path,'/'),'?',1),'#',1),200); if pth !~ '^/' then pth:='/'||pth; end if;
 if pth ~* '^/(admin|api)' then return false; end if;
 if (select count(*) from public.site_visits where vid=p_vid and visited_at>now()-interval '1 hour')>=150 then return false; end if;
 if (select count(*) from public.site_visits where visited_at>now()-interval '1 minute')>=600 then return false; end if;
 rh:=nullif(lower(substring(coalesce(p_ref,'') from '^https?://([^/:?#]+)')),'');
 rt:=case when rh is null then 'direct' when rh ~ '(^|\.)exampdfpro\.com$' then 'internal'
 when rh ~ '(google|bing|yahoo|duckduckgo|baidu|yandex)\.' then 'search'
 when rh ~ '(facebook|instagram|youtube|twitter|whatsapp|telegram|linkedin|pinterest|reddit)' or rh in ('t.co','t.me','x.com','wa.me','l.facebook.com') then 'social' else 'other' end;
 dv:=case when p_device in ('mobile','tablet','desktop') then p_device else 'desktop' end;
 if pid is not null and not exists(select 1 from public.pdf_products where id=pid) then pid:=null; end if;
 insert into public.site_visits(vid,sid,path,ref_type,ref_host,device,product_id) values(p_vid,p_sid,pth,rt,left(rh,100),dv,pid);
 if random()<0.01 then perform public.analytics_rollup(); end if; return true;
end $$;
revoke all on function public.track_visit(text,text,text,text,text,uuid) from public;
grant execute on function public.track_visit(text,text,text,text,text,uuid) to anon,authenticated;
create or replace function public.best_selling_products(p_limit int default 8) returns table(product_id uuid,sales bigint) language sql stable security definer set search_path=public as $$
 select pu.product_id,count(*)::bigint from public.purchases pu join public.orders o on o.id=pu.order_id and o.status='approved' and not o.is_test
 join public.profiles pr on pr.id=pu.user_id and pr.role='customer' join public.pdf_products p on p.id=pu.product_id and p.is_published and p.is_active and p.deleted_at is null
 group by pu.product_id order by count(*) desc limit greatest(p_limit,0);
$$;
grant execute on function public.best_selling_products(int) to anon,authenticated;
create or replace function public.admin_mark_order_test(p_order uuid,p_flag boolean) returns void language plpgsql security definer set search_path=public as $$
begin if not (public.is_admin() or public.has_perm('orders','edit')) then raise exception 'not allowed'; end if;
 update public.orders set is_test=coalesce(p_flag,false) where id=p_order; if not found then raise exception 'order not found'; end if; end $$;
revoke all on function public.admin_mark_order_test(uuid,boolean) from public,anon; grant execute on function public.admin_mark_order_test(uuid,boolean) to authenticated;
create or replace function public.admin_traffic_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f date:=coalesce(p_from,(now() at time zone 'Asia/Kolkata')::date-29); t date:=coalesce(p_to,(now() at time zone 'Asia/Kolkata')::date); today date:=(now() at time zone 'Asia/Kolkata')::date;
begin if not public.has_perm('analytics','view') then raise exception 'not allowed'; end if; if t<f or t-f>400 then raise exception 'invalid date range'; end if;
 return jsonb_build_object('tracking_started',(select min(visited_at) from public.site_visits),'range',jsonb_build_object('from',f,'to',t),
 'today',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid)) from public.site_visits where day=today),
 'last_7_days',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid)) from public.site_visits where day>today-7),
 'last_30_days',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid)) from public.site_visits where day>today-30),
 'range_totals',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid),'sessions',count(distinct sid)) from public.site_visits where day between f and t),
 'range_unique_visitors_exact',(select count(distinct vid) from public.site_visits where day between f and t),
 'daily',coalesce((select jsonb_agg(jsonb_build_object('day',day,'views',views,'visitors',visitors,'sessions',sessions) order by day) from (select day,count(*) views,count(distinct vid) visitors,count(distinct sid) sessions from public.site_visits where day between f and t group by day) d),'[]'::jsonb),
 'devices',(select jsonb_build_object('mobile',count(*) filter(where device='mobile'),'tablet',count(*) filter(where device='tablet'),'desktop',count(*) filter(where device='desktop')) from public.site_visits where day between f and t),
 'referrers',(select jsonb_build_object('direct',count(*) filter(where ref_type='direct'),'search',count(*) filter(where ref_type='search'),'social',count(*) filter(where ref_type='social'),'internal',count(*) filter(where ref_type='internal'),'other',count(*) filter(where ref_type='other')) from public.site_visits where day between f and t),
 'top_pages',coalesce((select jsonb_agg(x) from (select path,count(*) views,count(distinct vid) visitors from public.site_visits where day between f and t group by path order by count(*) desc limit 20) x),'[]'::jsonb),
 'top_referrer_sites',coalesce((select jsonb_agg(x) from (select ref_host host,count(*) views from public.site_visits where day between f and t and ref_host is not null and ref_type<>'internal' group by ref_host order by count(*) desc limit 10) x),'[]'::jsonb),
 'note','Counts only what was actually tracked. Detailed rows are kept 90 days.'); end $$;
create or replace function public.admin_product_performance(p_from date,p_to date,p_limit int default 100,p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f date:=coalesce(p_from,(now() at time zone 'Asia/Kolkata')::date-29); t date:=coalesce(p_to,(now() at time zone 'Asia/Kolkata')::date);
begin if not (public.has_perm('analytics','view') or public.has_perm('reports','view')) then raise exception 'not allowed'; end if; if t<f or t-f>400 then raise exception 'invalid date range'; end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(x) from (select p.id,p.title,(select count(*) from public.site_visits v where v.product_id=p.id and v.day between f and t) views,
 (select count(*) from public.affiliate_clicks c where c.product_id=p.id and (c.created_at at time zone 'Asia/Kolkata')::date between f and t) affiliate_clicks,
 (select count(*) from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' and not o.is_test join public.profiles pr on pr.id=o.user_id and pr.role='customer' where oi.product_id=p.id and (o.created_at at time zone 'Asia/Kolkata')::date between f and t) sales,
 (select coalesce(sum(oi.unit_price),0) from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' and not o.is_test join public.profiles pr on pr.id=o.user_id and pr.role='customer' where oi.product_id=p.id and (o.created_at at time zone 'Asia/Kolkata')::date between f and t) revenue
 from public.pdf_products p where p.deleted_at is null order by 3 desc,5 desc,p.title limit least(greatest(p_limit,1),500) offset greatest(p_offset,0)) x),'[]'::jsonb),'total_products',(select count(*) from public.pdf_products where deleted_at is null),'note','Test and staff orders are excluded.'); end $$;
create or replace function public.admin_sales_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f date:=coalesce(p_from,(now() at time zone 'Asia/Kolkata')::date-29); t date:=coalesce(p_to,(now() at time zone 'Asia/Kolkata')::date);
begin if not public.has_perm('reports','view') then raise exception 'not allowed'; end if; if t<f or t-f>400 then raise exception 'invalid date range'; end if;
 return jsonb_build_object('totals',(select jsonb_build_object('orders',count(*),'revenue',coalesce(sum(o.total),0),'discounts',coalesce(sum(o.discount_total),0),'commission_earned',coalesce(sum(o.commission_amount) filter(where o.commission_status='earned'),0),'commission_cancelled',coalesce(sum(o.commission_amount) filter(where o.commission_status='cancelled'),0),'affiliate_orders',count(*) filter(where o.affiliate_id is not null)) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date between f and t),
 'daily',coalesce((select jsonb_agg(x order by (x->>'day')) from (select jsonb_build_object('day',(o.created_at at time zone 'Asia/Kolkata')::date,'orders',count(*),'revenue',sum(o.total)) x from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date between f and t group by (o.created_at at time zone 'Asia/Kolkata')::date) d),'[]'::jsonb),
 'excluded_test_or_staff_orders',(select count(*) from public.orders o left join public.profiles pr on pr.id=o.user_id where o.status='approved' and (o.is_test or pr.role is distinct from 'customer') and (o.created_at at time zone 'Asia/Kolkata')::date between f and t),
 'refunded_orders',(select count(*) from public.orders o where o.status='refunded' and (o.created_at at time zone 'Asia/Kolkata')::date between f and t)); end $$;
create or replace function public.admin_affiliate_click_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f date:=coalesce(p_from,(now() at time zone 'Asia/Kolkata')::date-29); t date:=coalesce(p_to,(now() at time zone 'Asia/Kolkata')::date);
begin if not public.has_perm('affiliates','view') then raise exception 'not allowed'; end if; if t<f or t-f>400 then raise exception 'invalid date range'; end if;
 return jsonb_build_object('total_clicks',(select count(*) from public.affiliate_clicks c where (c.created_at at time zone 'Asia/Kolkata')::date between f and t),
 'by_affiliate',coalesce((select jsonb_agg(x) from (select a.id,a.name,count(c.id) clicks,count(distinct c.session_id) unique_sessions,(select count(*) from public.orders o where o.affiliate_id=a.id and o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date between f and t) sales from public.affiliates a left join public.affiliate_clicks c on c.affiliate_id=a.id and (c.created_at at time zone 'Asia/Kolkata')::date between f and t group by a.id,a.name order by count(c.id) desc limit 100) x),'[]'::jsonb),
 'by_product',coalesce((select jsonb_agg(x) from (select p.id,p.title,count(c.id) clicks from public.affiliate_clicks c join public.pdf_products p on p.id=c.product_id where (c.created_at at time zone 'Asia/Kolkata')::date between f and t group by p.id,p.title order by count(c.id) desc limit 50) x),'[]'::jsonb),
 'by_link',coalesce((select jsonb_agg(x) from (select l.slug,a.name affiliate,count(c.id) clicks,count(distinct c.session_id) unique_sessions from public.affiliate_links l join public.affiliates a on a.id=l.affiliate_id left join public.affiliate_clicks c on c.link_id=l.id and (c.created_at at time zone 'Asia/Kolkata')::date between f and t group by l.slug,a.name order by count(c.id) desc limit 100) x),'[]'::jsonb)); end $$;
revoke all on function public.admin_traffic_report(date,date),public.admin_product_performance(date,date,int,int),public.admin_sales_report(date,date),public.admin_affiliate_click_report(date,date) from public,anon;
grant execute on function public.admin_traffic_report(date,date),public.admin_product_performance(date,date,int,int),public.admin_sales_report(date,date),public.admin_affiliate_click_report(date,date) to authenticated;
