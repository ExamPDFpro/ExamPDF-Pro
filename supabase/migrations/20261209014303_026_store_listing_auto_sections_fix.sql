-- Recovered from production Supabase migration history.
-- version: 20261209014303
-- name: 026_store_listing_auto_sections_fix

create or replace function public.store_list(p_section text default null,p_category text default null,p_search text default null,p_min numeric default null,p_max numeric default null,p_sort text default 'default',p_limit int default 20,p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare lim int:=least(greatest(coalesce(p_limit,20),1),50);off int:=greatest(coalesce(p_offset,0),0);s text:=nullif(btrim(coalesce(p_search,'')),'');cat uuid;total bigint;rows jsonb;srt text;sec public.store_sections%rowtype;catrow jsonb;
begin
 if p_category is not null then
  select id into cat from public.exam_categories where slug=p_category and not is_hidden;
  if cat is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'category',null,'section',null,'limit',lim,'offset',off);end if;
  select jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug,'description',c.description,'seo_title',c.seo_title,'seo_description',c.seo_description)into catrow from public.exam_categories c where c.id=cat;
 end if;
 if p_section is not null then
  select * into sec from public.store_sections where key=p_section and(is_visible or public.has_perm('homepage','view'));
  if sec.key is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'category',catrow,'section',null,'limit',lim,'offset',off);end if;
 end if;
 srt:=case when coalesce(p_sort,'default')='default'then case when p_section is not null then 'section'else 'new'end else p_sort end;
 if srt not in('new','price_asc','price_desc','discount','popular','section')then srt:='new';end if;
 with sec_ids as(select ids.product_id,ids.ord from public.store_section_ids(p_section)ids where p_section is not null),
 base as(select p.id,p.created_at,p.selling_price,sc.ord,case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)else 0 end disc,coalesce(rs.sales,0)sales
  from public.pdf_products p left join sec_ids sc on sc.product_id=p.id left join public.real_sales()rs on rs.product_id=p.id
  where p.is_published and p.is_active and p.deleted_at is null and(p_section is null or sc.product_id is not null)and(cat is null or p.category_id=cat)
  and(s is null or p.title ilike '%'||s||'%'or p.exam_name ilike '%'||s||'%'or exists(select 1 from unnest(p.tags)t where t ilike '%'||s||'%'))
  and(p_min is null or p.selling_price>=p_min)and(p_max is null or p.selling_price<=p_max))
 select count(*)into total from base;
 with sec_ids as(select ids.product_id,ids.ord from public.store_section_ids(p_section)ids where p_section is not null),
 base as(select p.id,p.created_at,p.selling_price,sc.ord,case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)else 0 end disc,coalesce(rs.sales,0)sales
  from public.pdf_products p left join sec_ids sc on sc.product_id=p.id left join public.real_sales()rs on rs.product_id=p.id
  where p.is_published and p.is_active and p.deleted_at is null and(p_section is null or sc.product_id is not null)and(cat is null or p.category_id=cat)
  and(s is null or p.title ilike '%'||s||'%'or p.exam_name ilike '%'||s||'%'or exists(select 1 from unnest(p.tags)t where t ilike '%'||s||'%'))
  and(p_min is null or p.selling_price>=p_min)and(p_max is null or p.selling_price<=p_max)),
 ranked as(select b.id,row_number()over(order by case when srt='price_asc'then b.selling_price end asc nulls last,case when srt='price_desc'then b.selling_price end desc nulls last,case when srt='discount'then b.disc end desc nulls last,case when srt='popular'then b.sales end desc nulls last,case when srt='section'then b.ord end asc nulls last,b.created_at desc,b.id)rn from base b)
 select coalesce(jsonb_agg(public.store_card(p)order by r.rn),'[]'::jsonb)into rows from ranked r join public.pdf_products p on p.id=r.id where r.rn>off and r.rn<=off+lim;
 return jsonb_build_object('total',total,'rows',rows,'category',catrow,'section',case when sec.key is null then null else jsonb_build_object('key',sec.key,'title',sec.title,'subtitle',sec.subtitle,'seo_title',sec.seo_title,'seo_description',sec.seo_description)end,'limit',lim,'offset',off,'sort',srt);
end $$;
