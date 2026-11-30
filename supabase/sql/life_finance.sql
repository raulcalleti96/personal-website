-- Empire_Life: one private finance document per user.
-- Run once in the Supabase dashboard (SQL editor). Row-level security means each
-- account can only ever read and write its own row.
create table if not exists public.life_finance (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.life_finance enable row level security;

create policy "own row: select" on public.life_finance for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.life_finance for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.life_finance for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.life_finance for delete to authenticated using (auth.uid() = user_id);
