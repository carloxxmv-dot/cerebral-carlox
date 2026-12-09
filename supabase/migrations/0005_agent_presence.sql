create table if not exists public.agent_presence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  external_agent_id text not null,
  name text not null,
  role text not null default '',
  avatar text not null default 'auto' check (avatar in ('auto', 'messi', 'apache', 'carmelo', 'classic')),
  visible_in_room boolean not null default true,
  status text not null default 'sin_senal' check (status in ('trabajando', 'sin_encargo', 'espera', 'te_necesita', 'fallo', 'sin_senal')),
  activity_label text not null default '',
  last_heartbeat_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, external_agent_id)
);

create index if not exists agent_presence_org_idx
  on public.agent_presence (organization_id, created_at asc);

alter table public.agent_presence enable row level security;

drop policy if exists "agent_presence_select" on public.agent_presence;
create policy "agent_presence_select" on public.agent_presence
  for select using (public.is_org_member(organization_id));

drop policy if exists "agent_presence_write" on public.agent_presence;
create policy "agent_presence_write" on public.agent_presence
  for all
  using (public.can_write_org(organization_id))
  with check (public.can_write_org(organization_id));
