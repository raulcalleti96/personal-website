-- Empire_Life · Cuentas: bank accounts with their movements, shareable with another user.
-- Run once in the Supabase dashboard (SQL editor).
--   life_accounts         one row per account (name, colour, type, settings: categories + rules)
--   life_account_members  who can see/edit each account (the owner is added automatically)
--   life_movements        one row per movement of an account
-- Row-level security: you only see accounts you are a member of. Inviting someone by e-mail goes
-- through the life-share function (it needs the service role to look the user up).

create table if not exists public.life_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  color text not null default 'coral',
  tipo text not null default 'personal' check (tipo in ('personal', 'conjunta', 'otra')),
  config jsonb not null default '{}'::jsonb, -- { categorias: [...], reglasCat: [...], reglas: {...}, plan: bool }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.life_account_members (
  account_id uuid not null references public.life_accounts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null default 'editor' check (rol in ('owner', 'editor')),
  email text,
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);

create table if not exists public.life_movements (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.life_accounts (id) on delete cascade,
  fecha date not null,
  concepto text not null,
  importe numeric(12, 2) not null,       -- signed: positive comes in, negative goes out
  saldo numeric(12, 2),                  -- balance after the movement, when the statement has it
  banco_cat text,                        -- the bank's own category
  categoria text,                        -- id of the user's category (from the account settings)
  manual boolean not null default false, -- typed by hand, not imported
  clave text,                            -- dedupe key of imports
  creado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (account_id, clave)
);
create index if not exists life_movements_cuenta_fecha on public.life_movements (account_id, fecha);

-- Helpers used by the policies (security definer: they read the members table without recursion)
create or replace function public.life_es_miembro(aid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.life_account_members where account_id = aid and user_id = auth.uid());
$$;
create or replace function public.life_es_owner(aid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.life_accounts where id = aid and owner_id = auth.uid());
$$;

-- The creator becomes the owner member automatically
create or replace function public.life_alta_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.life_account_members (account_id, user_id, rol, email)
  values (new.id, new.owner_id, 'owner', (select email from auth.users where id = new.owner_id))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists life_accounts_alta_owner on public.life_accounts;
create trigger life_accounts_alta_owner after insert on public.life_accounts
  for each row execute function public.life_alta_owner();

-- Look a user up by e-mail: only the service role (the life-share function) may call this
create or replace function public.life_usuario_por_email(p_email text) returns table (id uuid, email text)
language sql security definer set search_path = public as $$
  select u.id, u.email::text from auth.users u where lower(u.email) = lower(p_email) limit 1;
$$;
revoke all on function public.life_usuario_por_email(text) from public, anon, authenticated;
grant execute on function public.life_usuario_por_email(text) to service_role;

alter table public.life_accounts enable row level security;
alter table public.life_account_members enable row level security;
alter table public.life_movements enable row level security;

create policy "members: select" on public.life_accounts for select to authenticated using (public.life_es_miembro(id));
create policy "owner: insert" on public.life_accounts for insert to authenticated with check (owner_id = auth.uid());
create policy "members: update" on public.life_accounts for update to authenticated using (public.life_es_miembro(id)) with check (public.life_es_miembro(id));
create policy "owner: delete" on public.life_accounts for delete to authenticated using (owner_id = auth.uid());

create policy "members: see members" on public.life_account_members for select to authenticated using (public.life_es_miembro(account_id));
create policy "owner or self: remove" on public.life_account_members for delete to authenticated
  using (public.life_es_owner(account_id) or user_id = auth.uid());

create policy "members: select" on public.life_movements for select to authenticated using (public.life_es_miembro(account_id));
create policy "members: insert" on public.life_movements for insert to authenticated with check (public.life_es_miembro(account_id));
create policy "members: update" on public.life_movements for update to authenticated using (public.life_es_miembro(account_id)) with check (public.life_es_miembro(account_id));
create policy "members: delete" on public.life_movements for delete to authenticated using (public.life_es_miembro(account_id));
