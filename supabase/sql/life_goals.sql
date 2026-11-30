-- Empire_Life: the yearly goals of each user (name, target, progress, year) as one private document.
-- Run once in the Supabase dashboard (SQL editor). Row-level security: each account only
-- sees and edits its own row.
create table if not exists public.life_goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.life_goals enable row level security;

create policy "own row: select" on public.life_goals for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.life_goals for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.life_goals for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.life_goals for delete to authenticated using (auth.uid() = user_id);
