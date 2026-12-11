-- 017_staff_permissions
-- Super Admin flag, restricted-admin flag, permission catalog and per-staff grants.
-- ADDITIVE. Existing admin behaviour is preserved: every existing admin keeps full power (admin_restricted=false).
-- STATUS: applied and tested on STAGING only (34/34 SQL tests). NOT applied to production.
-- Production rollout needs the owner's approval and a one-time data step (see bottom, commented out).

alter table public.profiles add column if not exists is_super boolean not null default false;
alter table public.profiles add column if not exists admin_restricted boolean not null default false;
alter table public.profiles drop constraint if exists profiles_super_not_restricted;
alter table public.profiles add constraint profiles_super_not_restricted check (not (is_super and admin_restricted));

create table if not exists public.permission_catalog (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  label text not null, grp text not null, sort_order int not null default 0
);
insert into public.permission_catalog(key,label,grp,sort_order) values
 ('homepage','Homepage sections, order and limits','Website',10),
 ('hero_slides','Hero slideshow','Website',20),
 ('announcement','Announcement bar','Website',30),
 ('pages','Pages and FAQ','Website',40),
 ('settings','Website settings','Website',50),
 ('seo','SEO','Website',60),
 ('translations','Translations','Website',70),
 ('social','Social links','Website',80),
 ('ads','Advertisements','Website',90),
 ('products','Products and PDFs','Catalog',110),
 ('pdf_files','PDF files and covers','Catalog',120),
 ('categories','Categories and sections','Catalog',130),
 ('content_types','Mock tests, question bank, papers, syllabus, updates, blog','Catalog',140),
 ('reviews','Reviews and statistics','Catalog',150),
 ('orders','Orders','Sales',210),
 ('payments','Payments (approve or reject)','Sales',220),
 ('refunds','Refunds','Sales',230),
 ('coupons','Coupons','Sales',240),
 ('affiliates','Affiliate accounts and rules','Affiliate',310),
 ('affiliate_links','Affiliate links','Affiliate',320),
 ('affiliate_payouts','Affiliate payouts','Affiliate',330),
 ('analytics','Analytics and traffic','Reports',410),
 ('reports','Sales and revenue reports','Reports',420),
 ('customers','Customer management','People',510),
 ('staff','Staff and permissions','People',520),
 ('notifications','Push notifications','People',530),
 ('callbacks','Callback requests','People',540)
on conflict (key) do nothing;

create table if not exists public.staff_permissions (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  perm text not null references public.permission_catalog(key) on delete cascade,
  can_view boolean not null default false, can_edit boolean not null default false,
  can_delete boolean not null default false, can_publish boolean not null default false,
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (profile_id, perm)
);
alter table public.permission_catalog enable row level security;
alter table public.staff_permissions enable row level security;
revoke all on public.permission_catalog from anon, authenticated; grant select on public.permission_catalog to authenticated;
revoke all on public.staff_permissions from anon, authenticated; grant select on public.staff_permissions to authenticated;
drop policy if exists "staff read catalog" on public.permission_catalog;
create policy "staff read catalog" on public.permission_catalog for select to authenticated using (true);
drop policy if exists "own or admin read permissions" on public.staff_permissions;
create policy "own or admin read permissions" on public.staff_permissions for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_disabled=false and p.admin_restricted=false) and public.mfa_ok();
$$;
create or replace function public.is_super() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_super and p.is_disabled=false) and public.mfa_ok();
$$;
create or replace function public.has_perm(p_perm text, p_action text default 'view') returns boolean language sql stable security definer set search_path=public as $$
 select coalesce((
  select case
    when pr.is_disabled then false
    when not public.mfa_ok() then false
    when pr.role='admin' and (pr.is_super or not pr.admin_restricted) then true
    when pr.role in ('admin','subadmin') then exists (
       select 1 from public.staff_permissions sp where sp.profile_id=pr.id and sp.perm=p_perm
         and case p_action when 'view' then sp.can_view when 'edit' then sp.can_edit when 'delete' then sp.can_delete when 'publish' then sp.can_publish else false end)
    else false end
  from public.profiles pr where pr.id=auth.uid()), false);
$$;
revoke all on function public.is_super(), public.has_perm(text,text) from public;
grant execute on function public.is_super(), public.has_perm(text,text) to anon, authenticated;

create or replace function public.admin_set_permission(p_target uuid, p_perm text, p_view boolean, p_edit boolean, p_delete boolean, p_publish boolean) returns void language plpgsql security definer set search_path=public as $$
declare t public.profiles%rowtype; v boolean; e boolean; d boolean; pb boolean;
begin
 if not (public.is_super() or public.is_admin()) then raise exception 'not allowed'; end if;
 select * into t from public.profiles where id=p_target;
 if t.id is null then raise exception 'user not found'; end if;
 if t.id=auth.uid() then raise exception 'you cannot change your own permissions'; end if;
 if t.role not in ('subadmin','admin') then raise exception 'target must be staff'; end if;
 if t.role='admin' and t.is_super then raise exception 'super admin has full control'; end if;
 if t.role='admin' and not public.is_super() then raise exception 'only super admin can change admin permissions'; end if;
 if not exists (select 1 from public.permission_catalog where key=p_perm) then raise exception 'unknown permission'; end if;
 e:=coalesce(p_edit,false); d:=coalesce(p_delete,false); pb:=coalesce(p_publish,false); v:=coalesce(p_view,false) or e or d or pb;
 if not public.is_super() and not (public.has_perm(p_perm,'view') and (not e or public.has_perm(p_perm,'edit')) and (not d or public.has_perm(p_perm,'delete')) and (not pb or public.has_perm(p_perm,'publish'))) then
   raise exception 'you cannot grant more than you hold'; end if;
 if not v then delete from public.staff_permissions where profile_id=p_target and perm=p_perm; return; end if;
 insert into public.staff_permissions(profile_id,perm,can_view,can_edit,can_delete,can_publish,granted_by,granted_at)
 values (p_target,p_perm,v,e,d,pb,auth.uid(),now())
 on conflict (profile_id,perm) do update set can_view=excluded.can_view,can_edit=excluded.can_edit,can_delete=excluded.can_delete,can_publish=excluded.can_publish,granted_by=auth.uid(),granted_at=now();
end $$;

create or replace function public.admin_revoke_all_permissions(p_target uuid) returns void language plpgsql security definer set search_path=public as $$
declare t public.profiles%rowtype;
begin
 if not (public.is_super() or public.is_admin()) then raise exception 'not allowed'; end if;
 select * into t from public.profiles where id=p_target;
 if t.id is null then raise exception 'user not found'; end if;
 if t.id=auth.uid() then raise exception 'you cannot change your own permissions'; end if;
 if t.role='admin' and not public.is_super() then raise exception 'only super admin can change admin permissions'; end if;
 delete from public.staff_permissions where profile_id=p_target;
end $$;

create or replace function public.super_set_admin_flags(p_target uuid, p_super boolean, p_restricted boolean) returns void language plpgsql security definer set search_path=public as $$
declare t public.profiles%rowtype;
begin
 if not public.is_super() then raise exception 'only super admin'; end if;
 select * into t from public.profiles where id=p_target;
 if t.id is null then raise exception 'user not found'; end if;
 if t.role<>'admin' then raise exception 'target must be an admin'; end if;
 if coalesce(p_super,false) and coalesce(p_restricted,false) then raise exception 'a super admin cannot be restricted'; end if;
 if t.is_super and not coalesce(p_super,false) and (select count(*) from public.profiles where is_super and role='admin' and not is_disabled and id<>t.id)=0 then
   raise exception 'at least one super admin must remain'; end if;
 update public.profiles set is_super=coalesce(p_super,false), admin_restricted=coalesce(p_restricted,false) where id=p_target;
end $$;

create or replace function public.my_permissions() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare pr public.profiles%rowtype; has_all boolean;
begin
 select * into pr from public.profiles where id=auth.uid();
 if pr.id is null or pr.is_disabled or pr.role not in ('admin','subadmin') or not public.mfa_ok() then
   return jsonb_build_object('role',coalesce(pr.role,'anon'),'is_super',false,'restricted',false,'perms','{}'::jsonb); end if;
 has_all := pr.role='admin' and (pr.is_super or not pr.admin_restricted);
 return jsonb_build_object('role',pr.role,'is_super',pr.role='admin' and pr.is_super,'restricted',pr.admin_restricted,
  'perms', case when has_all then (select coalesce(jsonb_object_agg(c.key,'{"view":true,"edit":true,"delete":true,"publish":true}'::jsonb),'{}'::jsonb) from public.permission_catalog c)
   else coalesce((select jsonb_object_agg(sp.perm,jsonb_build_object('view',sp.can_view,'edit',sp.can_edit,'delete',sp.can_delete,'publish',sp.can_publish)) from public.staff_permissions sp where sp.profile_id=pr.id),'{}'::jsonb) end);
end $$;

create or replace function public.list_staff_permissions(p_target uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not (public.is_super() or public.is_admin()) then raise exception 'not allowed'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('perm',sp.perm,'view',sp.can_view,'edit',sp.can_edit,'delete',sp.can_delete,'publish',sp.can_publish,'granted_at',sp.granted_at) order by sp.perm) from public.staff_permissions sp where sp.profile_id=p_target),'[]'::jsonb);
end $$;

revoke all on function public.admin_set_permission(uuid,text,boolean,boolean,boolean,boolean), public.admin_revoke_all_permissions(uuid), public.super_set_admin_flags(uuid,boolean,boolean), public.my_permissions(), public.list_staff_permissions(uuid) from public, anon;
grant execute on function public.admin_set_permission(uuid,text,boolean,boolean,boolean,boolean), public.admin_revoke_all_permissions(uuid), public.super_set_admin_flags(uuid,boolean,boolean), public.my_permissions(), public.list_staff_permissions(uuid) to authenticated;

create or replace function public.admin_set_role(p_email text, p_role text) returns void language plpgsql security definer set search_path=public as $$
declare t uuid; cur text; tsuper boolean;
begin
 if not public.is_admin() then raise exception 'not allowed'; end if;
 if p_role not in ('customer','subadmin','admin') then raise exception 'bad role'; end if;
 select id, role, is_super into t, cur, tsuper from public.profiles where lower(email)=lower(trim(p_email));
 if t is null then raise exception 'user not found - they must sign up first'; end if;
 if t=auth.uid() then raise exception 'you cannot change your own role'; end if;
 if (p_role='admin' or cur='admin') and not public.is_super() then raise exception 'only super admin can change admin accounts'; end if;
 if tsuper and p_role<>'admin' then raise exception 'remove super admin status first'; end if;
 if p_role='customer' or p_role='admin' then delete from public.staff_permissions where profile_id=t; end if;
 update public.profiles set role=p_role where id=t;
end $$;

drop trigger if exists log_activity_trg on public.staff_permissions;
create trigger log_activity_trg after insert or update or delete on public.staff_permissions for each row execute function public.log_activity();

-- PRODUCTION ONLY, owner approval required (kept commented on purpose):
-- Without this, nobody is Super Admin after the migration and admin_set_role (create/demote admins) would be blocked.
-- update public.profiles set is_super=true
--  where id=(select id from public.profiles where role='admin' order by created_at limit 1)
--    and not exists (select 1 from public.profiles where is_super);
