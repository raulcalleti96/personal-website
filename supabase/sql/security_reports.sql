-- Empire · Seguridad: informes de los proyectos Supabase de cada sitio. Ejecutar una vez.
-- La clave de cada informe solo la lee la función life-security (service role): sin políticas.
create table if not exists public.security_reports (
  site_id uuid primary key references public.security_sites (id) on delete cascade,
  url text not null check (url ~ '^https://[a-z]{20}\.supabase\.co/functions/v1/security-report$'),
  clave text not null check (length(clave) >= 32)
);
alter table public.security_reports enable row level security;
