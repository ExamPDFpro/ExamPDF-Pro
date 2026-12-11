do $$
declare v_def text;
begin
  select pg_get_functiondef('public.settings_perm(text)'::regprocedure) into v_def;
  if position('when ''homepage_ui'' then ''homepage''' in v_def)=0 then
    raise exception 'settings_perm homepage_ui mapping missing';
  end if;
  v_def:=replace(v_def,'when ''homepage_ui'' then ''homepage''','when ''homepage_ui'' then ''homepage'' when ''footer'' then ''homepage'' when ''contact'' then ''homepage''');
  execute v_def;
end $$;
