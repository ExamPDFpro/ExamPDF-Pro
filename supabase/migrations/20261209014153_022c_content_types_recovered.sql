-- Recovered from production Supabase migration history.
-- version: 20261209014153
-- name: 022c_content_types_recovered

create table if not exists public.content_types(
 key text primary key check(key ~ '^[a-z0-9_]{2,40}$'),label text not null check(char_length(label)<=60),plural_label text not null check(char_length(plural_label)<=60),
 description text check(description is null or char_length(description)<=300),fields jsonb not null default '[]'::jsonb check(jsonb_typeof(fields)='array' and jsonb_array_length(fields)<=30),
 sort_order int not null default 100,is_active boolean not null default true,is_system boolean not null default false,home_limit int not null default 5 check(home_limit between 1 and 24)
);
create table if not exists public.content_items(
 id uuid primary key default gen_random_uuid(),type_key text not null references public.content_types(key) on delete restrict,
 title text not null check(char_length(title) between 1 and 200),slug text not null check(slug ~ '^[a-z0-9][a-z0-9-]{0,120}$'),
 summary text check(summary is null or char_length(summary)<=500),body text check(body is null or char_length(body)<=50000),
 cover_url text check(cover_url is null or cover_url ~* '^(https://|/)'),file_url text check(file_url is null or file_url ~* '^(https://|/)'),
 external_url text check(external_url is null or external_url ~* '^https?://'),category_id uuid references public.exam_categories(id) on delete set null,
 exam_name text check(exam_name is null or char_length(exam_name)<=120),tags text[] not null default '{}' check(cardinality(tags)<=30),
 data jsonb not null default '{}'::jsonb check(jsonb_typeof(data)='object'),status text not null default 'draft' check(status in('draft','published','archived')),
 published_at timestamptz,is_featured boolean not null default false,sort_order int not null default 0,
 seo_title text check(seo_title is null or char_length(seo_title)<=120),seo_description text check(seo_description is null or char_length(seo_description)<=300),
 is_demo boolean not null default false,created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(type_key,slug)
);
create index if not exists content_items_list_idx on public.content_items(type_key,is_featured desc,sort_order,published_at desc) where status='published';
create index if not exists content_items_cat_idx on public.content_items(category_id) where status='published';
create index if not exists content_items_title_trgm on public.content_items using gin(title gin_trgm_ops);
alter table public.content_types enable row level security;alter table public.content_items enable row level security;
revoke all on public.content_types,public.content_items from anon,authenticated;
grant select on public.content_types,public.content_items to anon,authenticated;grant insert,update,delete on public.content_types,public.content_items to authenticated;
drop policy if exists "public active types" on public.content_types;
create policy "public active types" on public.content_types for select to anon,authenticated using(is_active or public.has_perm('content_types','view'));
drop policy if exists "perm write types" on public.content_types;
create policy "perm write types" on public.content_types for insert to authenticated with check(public.has_perm('content_types','edit'));
drop policy if exists "perm update types" on public.content_types;
create policy "perm update types" on public.content_types for update to authenticated using(public.has_perm('content_types','edit')) with check(public.has_perm('content_types','edit'));
drop policy if exists "perm delete types" on public.content_types;
create policy "perm delete types" on public.content_types for delete to authenticated using(not is_system and public.has_perm('content_types','delete'));
drop policy if exists "public published items" on public.content_items;
create policy "public published items" on public.content_items for select to anon,authenticated using(status='published' and exists(select 1 from public.content_types t where t.key=type_key and t.is_active));
drop policy if exists "perm view items" on public.content_items;
create policy "perm view items" on public.content_items for select to authenticated using(public.has_perm('content_types','view'));
drop policy if exists "perm insert items" on public.content_items;
create policy "perm insert items" on public.content_items for insert to authenticated with check(public.has_perm('content_types','edit'));
drop policy if exists "perm update items" on public.content_items;
create policy "perm update items" on public.content_items for update to authenticated using(public.has_perm('content_types','edit')) with check(public.has_perm('content_types','edit'));
drop policy if exists "perm delete items" on public.content_items;
create policy "perm delete items" on public.content_items for delete to authenticated using(public.has_perm('content_types','delete'));
create or replace function public.content_items_before() returns trigger language plpgsql set search_path=public as $$
declare ty public.content_types%rowtype; f jsonb; v jsonb; k text; base text; cand text; n int:=1;
begin
 select * into ty from public.content_types where key=new.type_key;if ty.key is null then raise exception 'unknown content type';end if;
 if new.slug is null or length(trim(new.slug))=0 then base:=coalesce(nullif(trim(both '-' from lower(regexp_replace(coalesce(new.title,''),'[^a-zA-Z0-9]+','-','g'))),''),'item');base:=left(base,100);cand:=base;
 while exists(select 1 from public.content_items c where c.type_key=new.type_key and c.slug=cand and c.id is distinct from new.id)loop n:=n+1;cand:=base||'-'||n;end loop;new.slug:=cand;end if;
 for k in select jsonb_object_keys(new.data) loop
  f:=(select x from jsonb_array_elements(ty.fields)x where x->>'key'=k limit 1);if f is null then raise exception 'unknown field: %',k;end if;v:=new.data->k;if v is null or v='null'::jsonb then continue;end if;
  case f->>'kind' when 'number' then if jsonb_typeof(v)<>'number'then raise exception 'field % must be a number',k;end if;
  when 'bool' then if jsonb_typeof(v)<>'boolean'then raise exception 'field % must be true or false',k;end if;
  when 'url' then if jsonb_typeof(v)<>'string'or(v#>>'{}')!~*'^https?://'then raise exception 'field % must be an http(s) link',k;end if;
  when 'date' then begin perform(v#>>'{}')::date;exception when others then raise exception 'field % must be a date',k;end;
  when 'select' then if jsonb_typeof(v)<>'string'or not((f->'options')?(v#>>'{}'))then raise exception 'field % has an invalid option',k;end if;
  when 'longtext' then if jsonb_typeof(v)<>'string'or char_length(v#>>'{}')>20000 then raise exception 'field % is too long',k;end if;
  else if jsonb_typeof(v)<>'string'or char_length(v#>>'{}')>500 then raise exception 'field % must be text up to 500 characters',k;end if;end case;
 end loop;
 new.updated_at:=now();if new.status='published' and(tg_op='INSERT'or old.status is distinct from 'published')and new.published_at is null then new.published_at:=now();end if;return new;
end $$;
create or replace function public.content_items_guard_publish() returns trigger language plpgsql set search_path=public as $$
begin if auth.uid() is null then return new;end if;if public.is_admin() or public.has_perm('content_types','publish')then return new;end if;
 if(tg_op='INSERT'and new.status='published')or(tg_op='UPDATE'and new.status='published'and old.status is distinct from 'published')then raise exception 'publish permission required';end if;return new;end $$;
drop trigger if exists content_items_before_trg on public.content_items;create trigger content_items_before_trg before insert or update on public.content_items for each row execute function public.content_items_before();
drop trigger if exists content_items_guard_publish_trg on public.content_items;create trigger content_items_guard_publish_trg before insert or update on public.content_items for each row execute function public.content_items_guard_publish();
drop trigger if exists log_activity_trg on public.content_items;create trigger log_activity_trg after insert or update or delete on public.content_items for each row execute function public.log_activity();
drop trigger if exists log_activity_trg on public.content_types;create trigger log_activity_trg after insert or update or delete on public.content_types for each row execute function public.log_activity();
revoke all on function public.content_items_before(),public.content_items_guard_publish() from public,anon,authenticated;
insert into public.content_types(key,label,plural_label,description,fields,sort_order,is_active,is_system,home_limit)values
('mock_test','Online Mock Test','Online Mock Tests','Chapter-wise and full-length tests','[{"key":"questions","kind":"number","label":"Number of questions"},{"key":"duration_min","kind":"number","label":"Duration (minutes)"},{"key":"total_marks","kind":"number","label":"Total marks"},{"key":"difficulty","kind":"select","label":"Difficulty","options":["Easy","Medium","Hard"]},{"key":"access","kind":"select","label":"Access","options":["Free","Paid"]},{"key":"start_url","kind":"url","label":"Test link"}]'::jsonb,10,true,true,5),
('question_bank','Question Bank','Question Bank','Topic-wise MCQs with explanation','[{"key":"subject","kind":"text","label":"Subject"},{"key":"chapter","kind":"text","label":"Chapter"},{"key":"question_count","kind":"number","label":"Number of questions"},{"key":"language","kind":"text","label":"Language"},{"key":"has_explanations","kind":"bool","label":"Has explanations"}]'::jsonb,20,true,true,5),
('previous_paper','Previous Year Paper','Previous Year Papers','Real papers of earlier exams','[{"key":"year","kind":"number","label":"Year"},{"key":"shift","kind":"text","label":"Shift or set"},{"key":"language","kind":"text","label":"Language"},{"key":"answer_key_url","kind":"url","label":"Answer key link"}]'::jsonb,30,true,true,5),
('syllabus','Syllabus and Exam Pattern','Syllabus and Exam Pattern','Know the syllabus and pattern','[{"key":"exam_pattern","kind":"longtext","label":"Exam pattern"},{"key":"total_marks","kind":"number","label":"Total marks"},{"key":"duration","kind":"text","label":"Duration"},{"key":"last_updated","kind":"date","label":"Last updated"}]'::jsonb,40,true,true,5),
('free_material','Free Study Material','Free Study Materials','Free notes and practice','[{"key":"material_type","kind":"select","label":"Type","options":["Notes","PDF","Current Affairs","Practice"]},{"key":"login_required","kind":"bool","label":"Login required"}]'::jsonb,50,true,true,5),
('exam_update','Exam Update','Exam Updates','Notification, admit card, answer key, result, exam calendar','[{"key":"kind","kind":"select","label":"Kind","options":["Notification","Admit Card","Answer Key","Result","Exam Calendar"]},{"key":"organisation","kind":"text","label":"Organisation"},{"key":"important_date","kind":"date","label":"Important date"},{"key":"last_date","kind":"date","label":"Last date"},{"key":"vacancies","kind":"number","label":"Vacancies"},{"key":"official_url","kind":"url","label":"Official link"}]'::jsonb,60,true,true,5),
('blog','Blog','Blog and Articles','Exam tips and guides','[{"key":"author","kind":"text","label":"Author"},{"key":"reading_minutes","kind":"number","label":"Reading time (minutes)"}]'::jsonb,70,true,true,5)
on conflict(key)do nothing;
create or replace function public.content_list(p_type text,p_search text default null,p_category text default null,p_kind text default null,p_limit int default 20,p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare lim int:=least(greatest(coalesce(p_limit,20),1),50);off int:=greatest(coalesce(p_offset,0),0);s text:=nullif(btrim(coalesce(p_search,'')),'');cat uuid;ty public.content_types%rowtype;total bigint;rows jsonb;
begin
 select * into ty from public.content_types where key=p_type and(is_active or public.has_perm('content_types','view'));if ty.key is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'type',null);end if;
 if p_category is not null then select id into cat from public.exam_categories where slug=p_category and not is_hidden;if cat is null then return jsonb_build_object('total',0,'rows','[]'::jsonb,'type',jsonb_build_object('key',ty.key,'label',ty.label,'plural_label',ty.plural_label,'description',ty.description));end if;end if;
 select count(*)into total from public.content_items i where i.type_key=p_type and i.status='published'and(cat is null or i.category_id=cat)and(p_kind is null or i.data->>'kind'=p_kind)and(s is null or i.title ilike '%'||s||'%'or i.exam_name ilike '%'||s||'%'or exists(select 1 from unnest(i.tags)t where t ilike '%'||s||'%'));
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'slug',x.slug,'title',x.title,'summary',x.summary,'cover_url',x.cover_url,'exam_name',x.exam_name,'tags',x.tags,'data',x.data,'published_at',x.published_at,'is_featured',x.is_featured,'is_demo',x.is_demo,'has_file',x.file_url is not null)order by x.is_featured desc,x.sort_order,x.published_at desc,x.id),'[]'::jsonb)into rows from(select * from public.content_items i where i.type_key=p_type and i.status='published'and(cat is null or i.category_id=cat)and(p_kind is null or i.data->>'kind'=p_kind)and(s is null or i.title ilike '%'||s||'%'or i.exam_name ilike '%'||s||'%'or exists(select 1 from unnest(i.tags)t where t ilike '%'||s||'%'))order by i.is_featured desc,i.sort_order,i.published_at desc,i.id limit lim offset off)x;
 return jsonb_build_object('total',total,'rows',rows,'limit',lim,'offset',off,'type',jsonb_build_object('key',ty.key,'label',ty.label,'plural_label',ty.plural_label,'description',ty.description,'fields',ty.fields));
end $$;
create or replace function public.content_detail(p_type text,p_slug text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare i public.content_items%rowtype;ty public.content_types%rowtype;rel jsonb;cat jsonb;
begin
 select * into ty from public.content_types where key=p_type and is_active;if ty.key is null then return null;end if;
 select * into i from public.content_items where type_key=p_type and slug=p_slug and status='published';if i.id is null then return null;end if;
 select jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug)into cat from public.exam_categories c where c.id=i.category_id;
 select coalesce(jsonb_agg(jsonb_build_object('slug',r.slug,'title',r.title,'summary',r.summary,'published_at',r.published_at)),'[]'::jsonb)into rel from(select * from public.content_items x where x.type_key=p_type and x.status='published'and x.id<>i.id order by(x.category_id is not distinct from i.category_id)desc,x.published_at desc limit 6)r;
 return jsonb_build_object('id',i.id,'type',jsonb_build_object('key',ty.key,'label',ty.label,'plural_label',ty.plural_label,'fields',ty.fields),'slug',i.slug,'title',i.title,'summary',i.summary,'body',i.body,'cover_url',i.cover_url,'file_url',i.file_url,'external_url',i.external_url,'category',cat,'exam_name',i.exam_name,'tags',i.tags,'data',i.data,'published_at',i.published_at,'updated_at',i.updated_at,'seo_title',i.seo_title,'seo_description',i.seo_description,'is_demo',i.is_demo,'related',rel);
end $$;
grant execute on function public.content_list(text,text,text,text,int,int),public.content_detail(text,text) to anon,authenticated;
