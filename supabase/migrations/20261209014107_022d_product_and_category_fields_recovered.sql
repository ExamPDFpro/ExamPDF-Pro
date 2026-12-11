-- Recovered from production Supabase migration history.
-- version: 20261209014107
-- name: 022d_product_and_category_fields_recovered

alter table public.exam_categories add column if not exists slug text;
alter table public.exam_categories add column if not exists description text;
alter table public.exam_categories add column if not exists seo_title text;
alter table public.exam_categories add column if not exists seo_description text;
update public.exam_categories set slug=trim(both '-' from regexp_replace(lower(name),'[^a-z0-9]+','-','g')) where slug is null or slug='';
update public.exam_categories set slug=coalesce(nullif(slug,''),'category-'||left(id::text,8));
create unique index if not exists exam_categories_slug_key on public.exam_categories(slug);
alter table public.pdf_products add column if not exists exam_name text check(exam_name is null or char_length(exam_name)<=120);
alter table public.pdf_products add column if not exists edition text check(edition is null or char_length(edition)<=60);
alter table public.pdf_products add column if not exists language text check(language is null or char_length(language)<=40);
alter table public.pdf_products add column if not exists format text not null default 'PDF eBook' check(char_length(format)<=40);
alter table public.pdf_products add column if not exists publisher text check(publisher is null or char_length(publisher)<=120);
alter table public.pdf_products add column if not exists published_on date;
alter table public.pdf_products add column if not exists tags text[] not null default '{}' check(cardinality(tags)<=30);
alter table public.pdf_products add column if not exists seo_title text check(seo_title is null or char_length(seo_title)<=120);
alter table public.pdf_products add column if not exists seo_description text check(seo_description is null or char_length(seo_description)<=300);
alter table public.pdf_products add column if not exists badge text check(badge is null or badge in('featured','new','offer','limited'));
alter table public.pdf_products add column if not exists highlights jsonb not null default '[]'::jsonb check(jsonb_typeof(highlights)='array' and jsonb_array_length(highlights)<=20);
alter table public.pdf_products add column if not exists contents jsonb not null default '[]'::jsonb check(jsonb_typeof(contents)='array' and jsonb_array_length(contents)<=100);
alter table public.pdf_products add column if not exists faqs jsonb not null default '[]'::jsonb check(jsonb_typeof(faqs)='array' and jsonb_array_length(faqs)<=30);
alter table public.pdf_products add column if not exists related_resources jsonb not null default '[]'::jsonb check(jsonb_typeof(related_resources)='array' and jsonb_array_length(related_resources)<=20);
alter table public.pdf_products add column if not exists delivery_info text check(delivery_info is null or char_length(delivery_info)<=1000);
alter table public.pdf_products add column if not exists terms text check(terms is null or char_length(terms)<=3000);
alter table public.pdf_products add column if not exists tax_note text check(tax_note is null or char_length(tax_note)<=200);
alter table public.pdf_products add column if not exists stock_mode text not null default 'unlimited' check(stock_mode in('unlimited','limited'));
alter table public.pdf_products add column if not exists stock_qty integer check(stock_qty is null or stock_qty>=0);
alter table public.pdf_products add column if not exists related_product_ids uuid[] not null default '{}' check(cardinality(related_product_ids)<=20);
alter table public.pdf_products add column if not exists product_type text not null default 'pdf' check(product_type in('pdf','combo'));
alter table public.pdf_products add column if not exists combo_items uuid[] not null default '{}' check(cardinality(combo_items)<=30);
alter table public.pdf_products add column if not exists is_demo boolean not null default false;
alter table public.pdf_secure_files add column if not exists sha256 text check(sha256 is null or sha256 ~ '^[0-9a-f]{64}$');
alter table public.pdf_secure_files add column if not exists size_bytes bigint check(size_bytes is null or size_bytes>=0);
create unique index if not exists pdf_secure_files_sha_key on public.pdf_secure_files(sha256) where sha256 is not null;
create index if not exists pdf_products_tags_idx on public.pdf_products using gin(tags);
create extension if not exists pg_trgm;
create index if not exists pdf_products_title_trgm on public.pdf_products using gin(title gin_trgm_ops);
create index if not exists pdf_products_category_idx on public.pdf_products(category_id,created_at desc) where is_published and is_active and deleted_at is null;
create index if not exists pdf_products_latest_idx on public.pdf_products(created_at desc) where is_published and is_active and deleted_at is null;
