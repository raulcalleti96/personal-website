-- Empire_Life · Salud: data sent from the iPhone (Shortcuts) by the life-health function.
-- Run once in the Supabase dashboard (SQL editor). Row-level security: each account only sees its own rows.

-- One ingest token per user. Only its SHA-256 hash is stored; the token itself is shown once in the app.
create table if not exists public.life_health_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.life_health_tokens enable row level security;
create policy "own row: select" on public.life_health_tokens for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.life_health_tokens for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.life_health_tokens for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.life_health_tokens for delete to authenticated using (auth.uid() = user_id);

-- One row per user and day. The function (service role) writes; the app only reads.
create table if not exists public.life_health_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  pasos integer check (pasos between 0 and 150000),
  sueno_horas numeric(4, 2) check (sueno_horas between 0 and 24), -- the night that ends on `fecha`
  peso_kg numeric(5, 2) check (peso_kg between 20 and 400),
  updated_at timestamptz not null default now(),
  primary key (user_id, fecha)
);
alter table public.life_health_days enable row level security;
create policy "own rows: select" on public.life_health_days for select to authenticated using (auth.uid() = user_id);
create policy "own rows: delete" on public.life_health_days for delete to authenticated using (auth.uid() = user_id);
