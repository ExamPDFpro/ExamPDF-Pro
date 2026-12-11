-- Recovered from production Supabase migration history.
-- version: 20261209014125
-- name: 022b_store_rpcs_recovered

create or replace function public.real_sales() returns table(product_id uuid,sales bigint) language sql stable security definer set search_path=public as $$
 select oi.product_id,count(*)::bigint from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' and not o.is_test join public.profiles pr on pr.id=o.user_id and pr.role='customer' group by oi.product_id $$;
create or replace function public.store_categories() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'name_bn',c.name_bn,'name_hi',c.name_hi,'slug',c.slug,'image_url',c.image_url,'count',coalesce(n.cnt,0)) order by c.sort_order,c.name),'[]'::jsonb)
 from public.exam_categories c left join(select category_id,count(*)cnt from public.pdf_products where is_published and is_active and deleted_at is null group by category_id)n on n.category_id=c.id where not c.is_hidden $$;
create or replace function public.store_section_ids(p_key text) returns table(product_id uuid,ord bigint) language plpgsql stable security definer set search_path=public as $$
declare s public.store_sections%rowtype;
begin
 select * into s from public.store_sections where key=p_key and(is_visible or public.has_perm('homepage','view'));if s.key is null then return;end if;
 return query
 with manual as(select pp.product_id pid,row_number()over(order by pp.position,pp.created_at,pp.product_id)rn from public.product_placements pp join public.pdf_products p on p.id=pp.product_id and p.is_published and p.is_active and p.deleted_at is null where pp.section_key=s.key and s.mode in('manual','mixed')),
 sales as(select * from public.real_sales()),
 auto as(select x.id pid,row_number()over(order by x.k1 desc,x.k2 desc,x.id)rn from(select p.id,
 case s.source when 'sales' then coalesce(sa.sales,0)::numeric when 'discount' then case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)else 0 end when 'featured' then case when p.is_featured then 1 else 0 end when 'combo' then case when p.product_type='combo' then 1 else 0 end when 'latest' then 1 else 0 end k1,
 case s.source when 'featured' then -p.featured_order::numeric else extract(epoch from p.created_at) end k2 from public.pdf_products p left join sales sa on sa.product_id=p.id where p.is_published and p.is_active and p.deleted_at is null and s.mode in('auto','mixed') and s.source<>'none' and p.id not in(select m.pid from manual m))x where x.k1>0)
 select m.pid,m.rn from manual m union all select a.pid,a.rn+(select count(*)from manual)from auto a order by 2;
end $$;
create or replace function public.store_home() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare o jsonb:='[]'::jsonb;s record;items jsonb;
begin for s in select * from public.store_sections where is_visible order by home_order,key loop
 select coalesce(jsonb_agg(public.store_card(p)order by i.ord),'[]'::jsonb)into items from(select ids.product_id,ids.ord from public.store_section_ids(s.key)ids order by ids.ord limit s.home_limit)i join public.pdf_products p on p.id=i.product_id;
 o:=o||jsonb_build_array(jsonb_build_object('key',s.key,'title',s.title,'subtitle',s.subtitle,'mode',s.mode,'source',s.source,'view_all_label',s.view_all_label,'limit',s.home_limit,'count',jsonb_array_length(items),'items',items));end loop;return o;end $$;
create or replace function public.store_list(p_section text default null,p_category text default null,p_search text default null,p_min numeric default null,p_max numeric default null,p_sort text default 'default',p_limit int default 20,p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare lim int:=least(greatest(coalesce(p_limit,20),1),50);off int:=greatest(coalesce(p_offset,0),0);s text:=nullif(btrim(coalesce(p_search,'')),'');cat uuid;total bigint;rows jsonb;srt text;sec public.store_sections%rowtype;catrow jsonb;
begin
 if p_category is not null then select id into cat from public.exam_categories where slug=p_category and not is_hidden;if cat is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'category',null,'section',null,'limit',lim,'offset',off);end if;select jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug,'description',c.description,'seo_title',c.seo_title,'seo_description',c.seo_description)into catrow from public.exam_categories c where c.id=cat;end if;
 if p_section is not null then select * into sec from public.store_sections where key=p_section and(is_visible or public.has_perm('homepage','view'));if sec.key is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'category',catrow,'section',null,'limit',lim,'offset',off);end if;end if;
 srt:=case when coalesce(p_sort,'default')='default'then case when p_section is not null then 'section'else 'new'end else p_sort end;if srt not in('new','price_asc','price_desc','discount','popular','section')then srt:='new';end if;
 with base as(select p.id,p.created_at,p.selling_price,pl.position,coalesce(rs.sales,0)sales,case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)else 0 end disc
 from public.pdf_products p left join public.product_placements pl on pl.product_id=p.id and pl.section_key=p_section left join public.real_sales()rs on rs.product_id=p.id
 where p.is_published and p.is_active and p.deleted_at is null and(p_section is null or pl.product_id is not null)and(cat is null or p.category_id=cat)
 and(s is null or p.title ilike '%'||s||'%' or p.exam_name ilike '%'||s||'%' or exists(select 1 from unnest(p.tags)t where t ilike '%'||s||'%'))and(p_min is null or p.selling_price>=p_min)and(p_max is null or p.selling_price<=p_max))
 select count(*)into total from base;
 with base as(select p.id,p.created_at,p.selling_price,pl.position,coalesce(rs.sales,0)sales,case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)else 0 end disc
 from public.pdf_products p left join public.product_placements pl on pl.product_id=p.id and pl.section_key=p_section left join public.real_sales()rs on rs.product_id=p.id
 where p.is_published and p.is_active and p.deleted_at is null and(p_section is null or pl.product_id is not null)and(cat is null or p.category_id=cat)
 and(s is null or p.title ilike '%'||s||'%' or p.exam_name ilike '%'||s||'%' or exists(select 1 from unnest(p.tags)t where t ilike '%'||s||'%'))and(p_min is null or p.selling_price>=p_min)and(p_max is null or p.selling_price<=p_max)),
 ranked as(select b.id,row_number()over(order by case when srt='price_asc'then b.selling_price end asc nulls last,case when srt='price_desc'then b.selling_price end desc nulls last,case when srt='discount'then b.disc end desc nulls last,case when srt='popular'then b.sales end desc nulls last,case when srt='section'then b.position end asc nulls last,b.created_at desc,b.id)rn from base b)
 select coalesce(jsonb_agg(public.store_card(p)order by r.rn),'[]'::jsonb)into rows from ranked r join public.pdf_products p on p.id=r.id where r.rn>off and r.rn<=off+lim;
 return jsonb_build_object('total',total,'rows',rows,'category',catrow,'section',case when sec.key is null then null else jsonb_build_object('key',sec.key,'title',sec.title,'subtitle',sec.subtitle,'seo_title',sec.seo_title,'seo_description',sec.seo_description)end,'limit',lim,'offset',off,'sort',srt);
end $$;
create or replace function public.store_recommendations(p_category text default null,p_limit int default 6) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare lim int:=least(greatest(coalesce(p_limit,6),1),12);cat uuid;in_cat jsonb;best jsonb;other jsonb;
begin if p_category is not null then select id into cat from public.exam_categories where slug=p_category and not is_hidden;end if;
 select coalesce(jsonb_agg(public.store_card(p)order by p.created_at desc),'[]'::jsonb)into in_cat from(select * from public.pdf_products where category_id=cat and is_published and is_active and deleted_at is null order by created_at desc limit lim)p;
 select coalesce(jsonb_agg(public.store_card(p)),'[]'::jsonb)into best from public.best_selling_products(lim)b join public.pdf_products p on p.id=b.product_id;
 select coalesce(jsonb_agg(public.store_card(p)order by p.created_at desc),'[]'::jsonb)into other from(select * from public.pdf_products where(cat is null or category_id is distinct from cat)and is_published and is_active and deleted_at is null order by created_at desc limit lim)p;
 return jsonb_build_object('in_category',jsonb_build_object('signal','new','items',coalesce(in_cat,'[]'::jsonb)),'best_selling',jsonb_build_object('signal','sales','items',coalesce(best,'[]'::jsonb)),'other_categories',jsonb_build_object('signal','new','items',coalesce(other,'[]'::jsonb)));
end $$;
revoke all on function public.real_sales(),public.store_card(public.pdf_products),public.store_section_ids(text) from public,anon,authenticated;
grant execute on function public.store_categories(),public.store_home(),public.store_list(text,text,text,numeric,numeric,text,int,int),public.store_recommendations(text,int) to anon,authenticated;
