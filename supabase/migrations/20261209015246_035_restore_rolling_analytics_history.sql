-- Recovered from production Supabase migration history.
-- version: 20261209015246
-- name: 035_restore_rolling_analytics_history

create or replace function public.admin_traffic_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f date:=coalesce(p_from,(now() at time zone 'Asia/Kolkata')::date-29);t date:=coalesce(p_to,(now() at time zone 'Asia/Kolkata')::date);today date:=(now() at time zone 'Asia/Kolkata')::date;r jsonb;
begin
 if not public.has_perm('analytics','view')then raise exception 'not allowed';end if;
 if t<f or t-f>400 then raise exception 'invalid date range';end if;
 r:=jsonb_build_object(
 'tracking_started',(select least((select min(visited_at)from public.site_visits),(select min(day)::timestamptz from public.site_stats_daily))),
 'range',jsonb_build_object('from',f,'to',t),
 'today',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid))from public.site_visits where day=today),
 'last_7_days',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid))from public.site_visits where day>today-7),
 'last_30_days',(select jsonb_build_object('views',count(*),'visitors',count(distinct vid))from public.site_visits where day>today-30),
 'range_totals',(select jsonb_build_object('views',coalesce(sum(v),0),'visitors',coalesce(sum(u),0),'sessions',coalesce(sum(s),0))from(
  select count(*)v,count(distinct vid)u,count(distinct sid)s from public.site_visits where day between f and t
  union all select coalesce(sum(views),0),coalesce(sum(visitors),0),coalesce(sum(sessions),0)from public.site_stats_daily where day between f and t)x),
 'range_unique_visitors_exact',(select count(distinct vid)from public.site_visits where day between f and t),
 'daily',coalesce((select jsonb_agg(jsonb_build_object('day',d,'views',v,'visitors',u,'sessions',s)order by d)from(
  select day d,count(*)v,count(distinct vid)u,count(distinct sid)s from public.site_visits where day between f and t group by day
  union all select day,views,visitors,sessions from public.site_stats_daily where day between f and t)z),'[]'::jsonb),
 'devices',(select jsonb_build_object('mobile',coalesce(sum(m),0),'tablet',coalesce(sum(tb),0),'desktop',coalesce(sum(dk),0))from(
  select count(*)filter(where device='mobile')m,count(*)filter(where device='tablet')tb,count(*)filter(where device='desktop')dk from public.site_visits where day between f and t
  union all select coalesce(sum(mobile),0),coalesce(sum(tablet),0),coalesce(sum(desktop),0)from public.site_stats_daily where day between f and t)y),
 'referrers',(select jsonb_build_object('direct',coalesce(sum(a),0),'search',coalesce(sum(b),0),'social',coalesce(sum(c),0),'internal',coalesce(sum(d),0),'other',coalesce(sum(e),0))from(
  select count(*)filter(where ref_type='direct')a,count(*)filter(where ref_type='search')b,count(*)filter(where ref_type='social')c,count(*)filter(where ref_type='internal')d,count(*)filter(where ref_type='other')e from public.site_visits where day between f and t
  union all select coalesce(sum(ref_direct),0),coalesce(sum(ref_search),0),coalesce(sum(ref_social),0),coalesce(sum(ref_internal),0),coalesce(sum(ref_other),0)from public.site_stats_daily where day between f and t)w),
 'top_pages',coalesce((select jsonb_agg(x)from(select path,count(*)views,count(distinct vid)visitors from public.site_visits where day between f and t group by path order by count(*)desc limit 20)x),'[]'::jsonb),
 'top_referrer_sites',coalesce((select jsonb_agg(x)from(select ref_host host,count(*)views from public.site_visits where day between f and t and ref_host is not null and ref_type<>'internal' group by ref_host order by count(*)desc limit 10)x),'[]'::jsonb),
 'note','Counts only what was actually tracked. Detailed rows are kept 90 days; older days are kept as daily totals (unique visitors then are per-day sums).');
 return r;
end $$;
