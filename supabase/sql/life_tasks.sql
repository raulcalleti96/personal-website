-- Empire_Life: the to-do list of each user as one private document.
-- Run once in the Supabase dashboard (SQL editor). Row-level security: each account only
-- sees and edits its own row.
create table if not exists public.life_tasks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.life_tasks enable row level security;

create policy "own row: select" on public.life_tasks for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.life_tasks for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.life_tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.life_tasks for delete to authenticated using (auth.uid() = user_id);
