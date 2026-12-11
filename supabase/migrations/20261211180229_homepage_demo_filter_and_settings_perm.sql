do $$
declare
  v_def text;
begin
  select pg_get_functiondef('public.store_home()'::regprocedure) into v_def;
  if position('limit s.home_limit' in v_def)=0 then
    raise exception 'store_home definition did not match expected version';
  end if;
  if position('join public.pdf_products p on p.id=i.product_id;' in v_def)=0 then
    raise exception 'store_home product join did not match expected version';
  end if;
  v_def:=replace(v_def,'limit s.home_limit','limit nullif(s.home_limit,0)');
  v_def:=replace(v_def,'join public.pdf_products p on p.id=i.product_id;','join public.pdf_products p on p.id=i.product_id and not p.is_demo;');
  execute v_def;

  select pg_get_functiondef('public.store_list(text,text,text,numeric,numeric,text,integer,integer)'::regprocedure) into v_def;
  if position('p.deleted_at is null and(p_section' in v_def)=0 then
    raise exception 'store_list definition did not match expected version';
  end if;
  v_def:=replace(v_def,'p.deleted_at is null and(p_section','p.deleted_at is null and not p.is_demo and(p_section');
  execute v_def;

  select pg_get_functiondef('public.settings_perm(text)'::regprocedure) into v_def;
  if position('else ''settings'' end' in v_def)=0 then
    raise exception 'settings_perm definition did not match expected version';
  end if;
  v_def:=replace(v_def,'else ''settings'' end','when ''homepage_ui'' then ''homepage'' else ''settings'' end');
  execute v_def;
end $$;
