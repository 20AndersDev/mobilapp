-- Eitt ferdig spel per rad. Berre serveren (service_role) har tilgang.
create table public.games (
  id uuid primary key,
  played_at timestamptz not null default now(),
  game text not null,
  results jsonb not null
);
create index games_played_at_idx on public.games (played_at desc);
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;
grant select, insert on public.games to service_role;
