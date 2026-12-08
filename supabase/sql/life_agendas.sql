-- Empire_Life · Agendas de contactos, compartibles con otra persona.
-- Run once in the Supabase dashboard (SQL editor), after life_accounts.sql and life_invites.sql.
--   life_agendas          one row per address book (name, colour)
--   life_agenda_members   who can see and edit each one (the owner is added automatically)
--   life_agenda_invites   pending invitations for people who have no user yet
--   life_contactos        one row per contact (name, mobile, postal addresses)
-- Row-level security: you only see agendas you are a member of. Inviting by e-mail goes through the
-- life-share function (redeploy it: it now handles agendas too).

create table if not exists public.life_agendas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  color text not null default 'coral',
  created_at timestamptz not null default now()
);

create table if not exists public.life_agenda_members (
  agenda_id uuid not null references public.life_agendas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null default 'editor' check (rol in ('owner', 'editor')),
  email text,
  created_at timestamptz not null default now(),
  primary key (agenda_id, user_id)
);

create table if not exists public.life_agenda_invites (
  agenda_id uuid not null references public.life_agendas (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (agenda_id, email)
);

create table if not exists public.life_contactos (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references public.life_agendas (id) on delete cascade,
  nombre text not null,
  movil text not null default '',
  direcciones jsonb not null default '[]'::jsonb,
  creado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_contactos_agenda on public.life_contactos (agenda_id);

create or replace function public.life_agenda_es_miembro(aid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.life_agenda_members where agenda_id = aid and user_id = auth.uid());
$$;
create or replace function public.life_agenda_es_owner(aid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.life_agendas where id = aid and owner_id = auth.uid());
$$;

create or replace function public.life_agenda_alta_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.life_agenda_members (agenda_id, user_id, rol, email)
  values (new.id, new.owner_id, 'owner', (select email from auth.users where id = new.owner_id))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists life_agendas_alta_owner on public.life_agendas;
create trigger life_agendas_alta_owner after insert on public.life_agendas
  for each row execute function public.life_agenda_alta_owner();

alter table public.life_agendas enable row level security;
alter table public.life_agenda_members enable row level security;
alter table public.life_agenda_invites enable row level security;
alter table public.life_contactos enable row level security;

-- The owner can read their row at once: INSERT ... RETURNING runs before the trigger adds them as a member
create policy "members: select" on public.life_agendas for select to authenticated using (owner_id = auth.uid() or public.life_agenda_es_miembro(id));
create policy "owner: insert" on public.life_agendas for insert to authenticated with check (owner_id = auth.uid());
create policy "members: update" on public.life_agendas for update to authenticated using (public.life_agenda_es_miembro(id)) with check (public.life_agenda_es_miembro(id));
create policy "owner: delete" on public.life_agendas for delete to authenticated using (owner_id = auth.uid());

create policy "members: see members" on public.life_agenda_members for select to authenticated using (public.life_agenda_es_miembro(agenda_id));
create policy "owner or self: remove" on public.life_agenda_members for delete to authenticated
  using (public.life_agenda_es_owner(agenda_id) or user_id = auth.uid());

create policy "owner: select invites" on public.life_agenda_invites for select to authenticated using (public.life_agenda_es_owner(agenda_id));
create policy "owner: delete invites" on public.life_agenda_invites for delete to authenticated using (public.life_agenda_es_owner(agenda_id));

create policy "members: select" on public.life_contactos for select to authenticated using (public.life_agenda_es_miembro(agenda_id));
create policy "members: insert" on public.life_contactos for insert to authenticated with check (public.life_agenda_es_miembro(agenda_id));
create policy "members: update" on public.life_contactos for update to authenticated using (public.life_agenda_es_miembro(agenda_id)) with check (public.life_agenda_es_miembro(agenda_id));
create policy "members: delete" on public.life_contactos for delete to authenticated using (public.life_agenda_es_miembro(agenda_id));

-- The app calls this on every start: pending invitations for MY verified e-mail become memberships,
-- for accounts and for agendas alike. (Replaces the version of life_invites.sql.)
create or replace function public.life_reclamar_invitaciones() returns integer
language plpgsql security definer set search_path = public as $$
declare
  correo text;
  n integer;
  m integer;
begin
  select lower(u.email) into correo from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
  if correo is null then
    return 0;
  end if;

  insert into public.life_account_members (account_id, user_id, rol, email)
  select i.account_id, auth.uid(), i.rol, correo from public.life_invites i where lower(i.email) = correo
  on conflict do nothing;
  get diagnostics n = row_count;
  delete from public.life_invites where lower(email) = correo;

  insert into public.life_agenda_members (agenda_id, user_id, rol, email)
  select i.agenda_id, auth.uid(), 'editor', correo from public.life_agenda_invites i where lower(i.email) = correo
  on conflict do nothing;
  get diagnostics m = row_count;
  delete from public.life_agenda_invites where lower(email) = correo;

  return n + m;
end $$;
revoke all on function public.life_reclamar_invitaciones() from public, anon;
grant execute on function public.life_reclamar_invitaciones() to authenticated;
