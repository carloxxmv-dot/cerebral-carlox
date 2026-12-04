-- Cerebral Carlos: Initial Supabase Schema with Organization-based RLS
-- Created: 2026-12-04

create extension if not exists "pgcrypto";

-- 1. Organizations & Memberships
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'reader')),
  status text not null default 'active' check (status in ('active', 'invited', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

-- Helper function: check active membership
create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.can_write_org(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role in ('owner', 'admin', 'editor')
  );
$$;

-- 2. Businesses & Brands
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  timezone text not null default 'Europe/Madrid',
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  name text not null,
  handle text,
  color text,
  editorial_identity jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Agents & Team Profiles
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  name text not null,
  role text,
  instructions text,
  status text not null default 'active',
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Documents & Revisions
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Boards
create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  title text not null,
  scene jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Posts & Editorial Calendar
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  title text,
  caption text,
  format text,
  status text not null default 'draft' check (status in ('draft', 'planned', 'manualPublished', 'published', 'failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  manual_evidence_url text,
  metadata jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Hook Tests & YouTube Library
create table if not exists public.hook_tests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  hypothesis text not null,
  variants jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.youtube_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  video_id text not null,
  url text not null,
  title text,
  tags text[] not null default '{}',
  last_position_seconds integer not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Media Assets & Audit Events
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  object_key text not null unique,
  mime_type text not null,
  size_bytes bigint not null,
  sha256 text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  resource_type text not null,
  resource_id uuid,
  created_at timestamptz not null default now()
);

-- Enable RLS on all tables
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.businesses enable row level security;
alter table public.brands enable row level security;
alter table public.agents enable row level security;
alter table public.documents enable row level security;
alter table public.boards enable row level security;
alter table public.posts enable row level security;
alter table public.hook_tests enable row level security;
alter table public.youtube_links enable row level security;
alter table public.media_assets enable row level security;
alter table public.audit_events enable row level security;

-- RLS Policies
create policy "orgs_select" on public.organizations for select using (public.is_org_member(id) or created_by = auth.uid());
create policy "orgs_insert" on public.organizations for insert with check (created_by = auth.uid());
create policy "orgs_update" on public.organizations for update using (public.can_write_org(id)) with check (public.can_write_org(id));

create policy "memberships_select" on public.memberships for select using (public.is_org_member(organization_id) or user_id = auth.uid());
create policy "memberships_insert" on public.memberships for insert with check (
  exists (select 1 from public.organizations o where o.id = organization_id and o.created_by = auth.uid())
  or exists (select 1 from public.memberships m where m.organization_id = organization_id and m.user_id = auth.uid() and m.status = 'active' and m.role in ('owner', 'admin'))
);

create policy "businesses_all" on public.businesses for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "brands_all" on public.brands for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "agents_all" on public.agents for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "documents_all" on public.documents for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "boards_all" on public.boards for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "posts_all" on public.posts for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "hook_tests_all" on public.hook_tests for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "youtube_links_all" on public.youtube_links for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "media_assets_all" on public.media_assets for all using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "audit_events_select" on public.audit_events for select using (public.is_org_member(organization_id));
create policy "audit_events_insert" on public.audit_events for insert with check (public.can_write_org(organization_id));

-- Private Storage bucket for media
insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;
