-- Cerebral Carlos: Full Workspace Sync, Boards, PDFs, Media Storage RLS, and Org Bootstrap

create table if not exists public.workspaces (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  schema_version integer not null default 1,
  display_name text not null default 'Carlos',
  dark_mode boolean not null default false,
  selected_brand_id text not null default '',
  brands jsonb not null default '[]'::jsonb,
  posts jsonb not null default '[]'::jsonb,
  agents jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  hooks jsonb not null default '[]'::jsonb,
  metrics jsonb not null default '[]'::jsonb,
  revision integer not null default 1,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

drop policy if exists "workspaces_select" on public.workspaces;
create policy "workspaces_select" on public.workspaces
  for select using (public.is_org_member(organization_id));

drop policy if exists "workspaces_insert" on public.workspaces;
create policy "workspaces_insert" on public.workspaces
  for insert with check (public.can_write_org(organization_id));

drop policy if exists "workspaces_update" on public.workspaces;
create policy "workspaces_update" on public.workspaces
  for update using (public.can_write_org(organization_id))
  with check (public.can_write_org(organization_id));

alter table public.documents
  add column if not exists html text not null default '',
  add column if not exists word_count integer not null default 0,
  add column if not exists favorite boolean not null default false;

create table if not exists public.workspace_boards (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id text not null,
  title text not null,
  scene jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, id)
);

alter table public.workspace_boards enable row level security;

drop policy if exists "workspace_boards_all" on public.workspace_boards;
create policy "workspace_boards_all" on public.workspace_boards
  for all using (public.is_org_member(organization_id))
  with check (public.can_write_org(organization_id));

create table if not exists public.pdf_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  filename text not null,
  size_bytes bigint not null,
  page_count integer not null,
  favorite boolean not null default false,
  object_key text not null unique,
  annotations jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pdf_documents enable row level security;

drop policy if exists "pdf_documents_all" on public.pdf_documents;
create policy "pdf_documents_all" on public.pdf_documents
  for all using (public.is_org_member(organization_id))
  with check (public.can_write_org(organization_id));

alter table public.youtube_links
  add column if not exists notes text not null default '',
  add column if not exists notes_doc jsonb,
  add column if not exists favorite boolean not null default false,
  add column if not exists duration_seconds integer,
  add column if not exists board_id text,
  add column if not exists notes_mode text default 'notes';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'youtube_links_org_video_unique'
  ) then
    alter table public.youtube_links
      add constraint youtube_links_org_video_unique unique (organization_id, video_id);
  end if;
end $$;

alter table public.media_assets
  add column if not exists filename text not null default '';

drop policy if exists "media_storage_select" on storage.objects;
create policy "media_storage_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "media_storage_insert" on storage.objects;
create policy "media_storage_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.can_write_org(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "media_storage_update" on storage.objects;
create policy "media_storage_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.can_write_org(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.can_write_org(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "media_storage_delete" on storage.objects;
create policy "media_storage_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.can_write_org(((storage.foldername(name))[1])::uuid)
  );

create or replace function public.bootstrap_user_workspace()
returns table (organization_id uuid, role text)
language plpgsql
security definer
set search_path = public, auth
as $$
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
