create table if not exists public.oauth_states (
  id uuid primary key default gen_random_uuid(),
  state text not null unique,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  brand_id text not null,
  provider text not null check (provider in ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube')),
  code_verifier text,
  redirect_uri text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists oauth_states_expires_idx on public.oauth_states (expires_at);

alter table public.oauth_states enable row level security;

drop policy if exists "oauth_states_owner" on public.oauth_states;
create policy "oauth_states_owner" on public.oauth_states
  for all
  using (user_id = auth.uid() and public.can_write_org(organization_id))
  with check (user_id = auth.uid() and public.can_write_org(organization_id));

create table if not exists public.social_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_id text not null,
  brand_name text not null default '',
  provider text not null check (provider in ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube')),
  account_id text not null,
  account_username text not null default '',
  account_type text not null default '',
  scopes text[] not null default '{}',
  capabilities jsonb not null default '{}'::jsonb,
  encrypted_access_token text not null,
  encrypted_refresh_token text,
  token_expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'expired', 'revoked', 'error')),
  last_error text,
  connected_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, brand_id, provider, account_id)
);

create index if not exists social_connections_org_brand_idx
  on public.social_connections (organization_id, brand_id, provider);

create index if not exists social_connections_provider_account_idx
  on public.social_connections (provider, account_id);

alter table public.social_connections enable row level security;

drop policy if exists "social_connections_select" on public.social_connections;
create policy "social_connections_select" on public.social_connections
  for select using (public.is_org_member(organization_id));

drop policy if exists "social_connections_write" on public.social_connections;
create policy "social_connections_write" on public.social_connections
  for all
  using (public.can_write_org(organization_id))
  with check (public.can_write_org(organization_id));

create table if not exists public.publish_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid references public.social_connections(id) on delete set null,
  brand_id text not null,
  post_id text,
  provider text not null check (provider in ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube')),
  media_kind text not null check (media_kind in ('image', 'reel', 'carousel')),
  idempotency_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('scheduled', 'queued', 'processing', 'published', 'failed', 'cancelled')),
  attempts integer not null default 0,
  remote_container_id text,
  remote_media_id text,
  remote_permalink text,
  last_error text,
  scheduled_for timestamptz,
  published_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists publish_jobs_org_brand_idx
  on public.publish_jobs (organization_id, brand_id, created_at desc);

alter table public.publish_jobs enable row level security;

drop policy if exists "publish_jobs_select" on public.publish_jobs;
create policy "publish_jobs_select" on public.publish_jobs
  for select using (public.is_org_member(organization_id));

drop policy if exists "publish_jobs_write" on public.publish_jobs;
create policy "publish_jobs_write" on public.publish_jobs
  for all
  using (public.can_write_org(organization_id))
  with check (public.can_write_org(organization_id));

create table if not exists public.social_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  confirmation_code text not null unique,
  provider text not null default 'instagram',
  provider_user_id text not null,
  status text not null default 'completed',
  deleted_connections integer not null default 0,
  requested_at timestamptz not null default now()
);

alter table public.social_deletion_requests enable row level security;
