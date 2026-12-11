-- Recovered from production Supabase migration history.
-- version: 20261209013957
-- name: 022a_store_schema_recovered

create table if not exists public.store_sections (
 key text primary key check(key ~ '^[a-z0-9_]{2,40}$'),
 title text not null check(char_length(title)<=80), subtitle text check(subtitle is null or char_length(subtitle)<=200),
 mode text not null default 'manual' check(mode in ('auto','manual','mixed')),
 source text not null default 'none' check(source in ('sales','latest','discount','featured','combo','none')),
 home_limit int not null default 5 check(home_limit between 1 and 24),
 is_visible boolean not null default true, home_order int not null default 100,
 view_all_label text check(view_all_label is null or char_length(view_all_label)<=40),
 seo_title text, seo_description text, is_system boolean not null default false, updated_at timestamptz not null default now()
);
create table if not exists public.product_placements (
 product_id uuid not null references public.pdf_products(id) on delete cascade,
 section_key text not null references public.store_sections(key) on delete cascade,
 position int not null default 0, created_at timestamptz not null default now(),
 primary key(product_id,section_key)
);
create index if not exists product_placements_section_idx on public.product_placements(section_key,position);
alter table public.store_sections enable row level security;
alter table public.product_placements enable row level security;
revoke all on public.store_sections,public.product_placements from anon,authenticated;
grant select on public.store_sections,public.product_placements to anon,authenticated;
grant insert,update,delete on public.store_sections,public.product_placements to authenticated;
drop policy if exists "public visible sections" on public.store_sections;
create policy "public visible sections" on public.store_sections for select to anon,authenticated using(is_visible or public.has_perm('homepage','view'));
drop policy if exists "perm insert sections" on public.store_sections;
create policy "perm insert sections" on public.store_sections for insert to authenticated with check(public.has_perm('homepage','edit'));
drop policy if exists "perm update sections" on public.store_sections;
create policy "perm update sections" on public.store_sections for update to authenticated using(public.has_perm('homepage','edit')) with check(public.has_perm('homepage','edit'));
drop policy if exists "perm delete sections" on public.store_sections;
create policy "perm delete sections" on public.store_sections for delete to authenticated using(not is_system and public.has_perm('homepage','delete'));
drop policy if exists "perm view placements" on public.product_placements;
create policy "perm view placements" on public.product_placements for select to authenticated using(public.has_perm('homepage','view') or public.has_perm('products','view'));
drop policy if exists "public visible placements" on public.product_placements;
create policy "public visible placements" on public.product_placements for select to anon using(exists(select 1 from public.store_sections s where s.key=section_key and s.is_visible));
drop policy if exists "perm write placements" on public.product_placements;
create policy "perm write placements" on public.product_placements for insert to authenticated with check(public.has_perm('homepage','edit') or public.has_perm('products','edit'));
drop policy if exists "perm update placements" on public.product_placements;
create policy "perm update placements" on public.product_placements for update to authenticated using(public.has_perm('homepage','edit') or public.has_perm('products','edit')) with check(public.has_perm('homepage','edit') or public.has_perm('products','edit'));
drop policy if exists "perm delete placements" on public.product_placements;
create policy "perm delete placements" on public.product_placements for delete to authenticated using(public.has_perm('homepage','edit') or public.has_perm('products','edit'));
create or replace function public.store_sections_touch() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at:=now(); return new; end $$;
drop trigger if exists store_sections_touch_trg on public.store_sections;
create trigger store_sections_touch_trg before update on public.store_sections for each row execute function public.store_sections_touch();
drop trigger if exists log_activity_trg on public.store_sections;
create trigger log_activity_trg after insert or update or delete on public.store_sections for each row execute function public.log_activity();
insert into public.store_sections(key,title,subtitle,mode,source,home_limit,is_visible,home_order,view_all_label,is_system) values
('best_selling','Bestselling PDFs','Based on real verified sales only','auto','sales',8,true,10,'View All',true),
('featured','Featured PDFs',null,'auto','featured',5,true,20,'View All',true),
('offers','Special Offers','Discounted PDFs','auto','discount',5,true,30,'View All Offers',true),
('latest','Latest / New PDF Uploads',null,'auto','latest',5,true,40,'View All New PDFs',true),
('combo','Combo Offers','Get more, save more','auto','combo',5,true,50,'View Combo Packs',true),
('mock_tests','Mock Test PDFs',null,'manual','none',5,true,60,'View All',true),
('question_bank','Question Bank PDFs',null,'manual','none',5,true,70,'View All',true),
('previous_papers','Previous Year Paper PDFs',null,'manual','none',5,true,80,'View All',true),
('syllabus','Syllabus & Exam Pattern PDFs',null,'manual','none',5,true,90,'View All',true)
on conflict(key) do nothing;
