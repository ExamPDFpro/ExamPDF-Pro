-- Hero slideshow: slides + slider settings. Built-in slides (new design, PDF book) can be disabled/reordered but never deleted.
create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  slide_type text not null default 'image' check (slide_type in ('new_design','pdf_book','image')),
  title text check (title is null or char_length(title) <= 120),
  subtitle text check (subtitle is null or char_length(subtitle) <= 240),
  image_desktop_url text check (image_desktop_url is null or image_desktop_url ~* '^(https://|/)'),
  image_mobile_url text check (image_mobile_url is null or image_mobile_url ~* '^(https://|/)'),
  button_text text check (button_text is null or char_length(button_text) <= 40),
  button_url text check (button_url is null or button_url ~* '^(https?://|/|#|\./)'),
  open_in_new_tab boolean not null default false,
  position int not null default 0,
  is_active boolean not null default true,
  seconds numeric(5,1) check (seconds is null or (seconds >= 1 and seconds <= 120)),
  starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists hero_slides_order_idx on public.hero_slides (position, created_at);
alter table public.hero_slides enable row level security;
revoke all on public.hero_slides from anon, authenticated; grant select on public.hero_slides to anon, authenticated; grant insert, update, delete on public.hero_slides to authenticated;
drop policy if exists "public active hero slides" on public.hero_slides;
create policy "public active hero slides" on public.hero_slides for select using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));
drop policy if exists "perm view hero slides" on public.hero_slides;
create policy "perm view hero slides" on public.hero_slides for select to authenticated using (public.has_perm('hero_slides','view'));
drop policy if exists "perm insert hero slides" on public.hero_slides;
create policy "perm insert hero slides" on public.hero_slides for insert to authenticated with check (public.has_perm('hero_slides','edit'));
drop policy if exists "perm update hero slides" on public.hero_slides;
create policy "perm update hero slides" on public.hero_slides for update to authenticated using (public.has_perm('hero_slides','edit')) with check (public.has_perm('hero_slides','edit'));
drop policy if exists "perm delete hero slides" on public.hero_slides;
create policy "perm delete hero slides" on public.hero_slides for delete to authenticated using (public.has_perm('hero_slides','delete'));

create or replace function public.hero_slides_touch() returns trigger language plpgsql set search_path=public as $$
begin
 new.updated_at := now();
 if tg_op='UPDATE' and old.slide_type in ('new_design','pdf_book') and new.slide_type is distinct from old.slide_type then raise exception 'built-in slide type cannot change'; end if;
 return new;
end $$;
drop trigger if exists hero_slides_touch_trg on public.hero_slides;
create trigger hero_slides_touch_trg before insert or update on public.hero_slides for each row execute function public.hero_slides_touch();
create or replace function public.hero_slides_guard_delete() returns trigger language plpgsql set search_path=public as $$
begin
 if old.slide_type in ('new_design','pdf_book') then raise exception 'built-in slide can only be disabled, not deleted'; end if;
 return old;
end $$;
drop trigger if exists hero_slides_guard_delete_trg on public.hero_slides;
create trigger hero_slides_guard_delete_trg before delete on public.hero_slides for each row execute function public.hero_slides_guard_delete();
revoke all on function public.hero_slides_touch(), public.hero_slides_guard_delete() from public, anon, authenticated;
drop trigger if exists log_activity_trg on public.hero_slides;
create trigger log_activity_trg after insert or update or delete on public.hero_slides for each row execute function public.log_activity();

insert into public.hero_slides(slide_type,title,position,is_active)
select v.t, v.n, v.p, true from (values ('new_design','Main hero (approved new design)',1),('pdf_book','PDF preview book hero (previous design)',2)) v(t,n,p)
where not exists (select 1 from public.hero_slides s where s.slide_type=v.t);

create or replace function public.admin_reorder_hero_slides(p_ids uuid[]) returns void language plpgsql security definer set search_path=public as $$
declare i int;
begin
 if not public.has_perm('hero_slides','edit') then raise exception 'not allowed'; end if;
 if p_ids is null or cardinality(p_ids)=0 or cardinality(p_ids)>100 then raise exception 'invalid list'; end if;
 for i in 1..cardinality(p_ids) loop update public.hero_slides set position=i where id=p_ids[i]; end loop;
end $$;
revoke all on function public.admin_reorder_hero_slides(uuid[]) from public, anon;
grant execute on function public.admin_reorder_hero_slides(uuid[]) to authenticated;

-- slider settings (admin chooses the time; any value from 1 to 120 seconds)
insert into public.website_settings(key,value) values ('hero_slider','{"autoplay":true,"seconds":5,"pause_on_hover":true,"show_arrows":true,"show_dots":true,"loop":true}'::jsonb) on conflict (key) do nothing;
create or replace function public.validate_hero_slider() returns trigger language plpgsql set search_path=public as $$
declare s numeric;
begin
 if new.key <> 'hero_slider' then return new; end if;
 begin s := (new.value->>'seconds')::numeric; exception when others then raise exception 'seconds must be a number'; end;
 if s is null or s < 1 or s > 120 then raise exception 'seconds must be between 1 and 120'; end if;
 if exists (select 1 from jsonb_each(new.value) e where e.key in ('autoplay','pause_on_hover','show_arrows','show_dots','loop') and jsonb_typeof(e.value) <> 'boolean') then raise exception 'on/off settings must be true or false'; end if;
 return new;
end $$;
drop trigger if exists website_settings_validate_hero_slider on public.website_settings;
create trigger website_settings_validate_hero_slider before insert or update on public.website_settings for each row execute function public.validate_hero_slider();
revoke all on function public.validate_hero_slider() from public, anon, authenticated;
