-- Empire · Dashboard de seguridad (fase 1: webs y dominios). Ejecutar una vez en el SQL editor.
--   security_admins  quién puede ver el módulo (se rellena a mano, ver al final)
--   security_sites   los sitios vigilados y el resultado de su última revisión

create table if not exists public.security_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.security_admins enable row level security;
-- Sin políticas: nadie la lee ni la escribe desde la web; solo la función de abajo.

create or replace function public.es_security_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.security_admins where user_id = auth.uid());
$$;
revoke all on function public.es_security_admin() from public, anon;
grant execute on function public.es_security_admin() to authenticated;

create table if not exists public.security_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dominio text not null,
  cliente text not null default '',
  dominio_caduca date,
  ultimo jsonb,
  revisado timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dominio)
);
alter table public.security_sites enable row level security;

drop policy if exists "admin: all" on public.security_sites;
create policy "admin: all" on public.security_sites for all to authenticated
  using (user_id = auth.uid() and public.es_security_admin())
  with check (user_id = auth.uid() and public.es_security_admin());

-- Después, date acceso (cambia el correo por el tuyo):
--   insert into public.security_admins select id from auth.users where email = 'TU_CORREO' on conflict do nothing;
