create or replace function public.bootstrap_user_workspace()
returns table (organization_id uuid, role text)
language plpgsql
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_org_id uuid;
  v_role text;
  v_slug text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select m.organization_id, m.role
  into v_org_id, v_role
  from public.memberships m
  where m.user_id = v_user_id
    and m.status = 'active'
  order by m.created_at asc
  limit 1;

  if v_org_id is not null then
    return query select v_org_id, v_role;
    return;
  end if;

  select u.email into v_email from auth.users u where u.id = v_user_id;
  v_slug := 'org-' || replace(v_user_id::text, '-', '');

  insert into public.organizations (name, slug, created_by)
  values (
    'Espacio de ' || coalesce(nullif(split_part(coalesce(v_email, ''), '@', 1), ''), 'Carlos'),
    v_slug,
    v_user_id
  )
  on conflict (slug) do update set updated_at = now()
  returning id into v_org_id;

  insert into public.memberships (organization_id, user_id, role, status)
  values (v_org_id, v_user_id, 'owner', 'active')
  on conflict (organization_id, user_id) do update set status = 'active';

  return query select v_org_id, 'owner'::text;
end;
$$;

revoke all on function public.bootstrap_user_workspace() from public;
grant execute on function public.bootstrap_user_workspace() to authenticated;
