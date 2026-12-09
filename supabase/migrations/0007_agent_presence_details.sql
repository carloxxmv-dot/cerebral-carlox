alter table public.agent_presence
  add column if not exists summary text not null default '',
  add column if not exists skills jsonb not null default '[]'::jsonb;
