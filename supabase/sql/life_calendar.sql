-- Empire_Life: the calendar links of each user (secret iCal addresses).
-- Run once in the Supabase dashboard (SQL editor). Row-level security: each account only
-- sees its own row. The links are private, so they never go in the code or in git.
create table if not exists public.life_calendar_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sources jsonb not null default '[]'::jsonb, -- [{ id, nombre, color, url }]
  updated_at timestamptz not null default now()
);

alter table public.life_calendar_sources enable row level security;

create policy "own row: select" on public.life_calendar_sources for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.life_calendar_sources for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.life_calendar_sources for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.life_calendar_sources for delete to authenticated using (auth.uid() = user_id);
