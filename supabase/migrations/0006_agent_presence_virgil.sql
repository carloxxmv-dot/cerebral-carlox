alter table public.agent_presence
  drop constraint if exists agent_presence_avatar_check;

alter table public.agent_presence
  add constraint agent_presence_avatar_check
  check (avatar in ('auto', 'messi', 'apache', 'carmelo', 'virgil', 'classic'));
