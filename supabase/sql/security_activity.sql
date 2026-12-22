-- Empire · Seguridad: actividad de la web propia. Ejecutar una vez, después de security.sql.
--   security_events     visitas, intentos de entrar y envíos del formulario (se guardan 30 días)
--   security_actividad  resumen para el panel: eventos, sesiones con IP, usuarios y base de datos

create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  tipo text not null,
  ruta text not null default '',
  ip text not null default '',
  pais text not null default '',
  agente text not null default '',
  origen text not null default ''
);
create index if not exists security_events_ts on public.security_events (ts desc);
create index if not exists security_events_ip on public.security_events (ip, ts desc);

-- Solo escriben las funciones (service role); solo lee el administrador del panel
alter table public.security_events enable row level security;
drop policy if exists "admin: select" on public.security_events;
create policy "admin: select" on public.security_events for select to authenticated using (public.es_security_admin());

create or replace function public.security_actividad() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_security_admin() then
    raise exception 'No autorizado';
  end if;
  delete from public.security_events where ts < now() - interval '30 days';
  return jsonb_build_object(
    'resumen', (
      select jsonb_build_object(
        'visitas24h', count(*) filter (where tipo = 'visita' and ts > now() - interval '24 hours'),
        'visitas7d', count(*) filter (where tipo = 'visita'),
        'ips7d', count(distinct nullif(ip, '')),
        'fallos7d', count(*) filter (where tipo = 'fallo_email'),
        'bots7d', count(*) filter (where tipo in ('contacto_bot', 'contacto_rechazado'))
      ) from public.security_events where ts > now() - interval '7 days'),
    'ips', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select ip, max(pais) as pais, count(*) as n, max(ts) as ultima from public.security_events
      where ts > now() - interval '7 days' and ip <> '' group by ip order by count(*) desc limit 10) x),
    'rutas', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select ruta, count(*) as n from public.security_events
      where ts > now() - interval '7 days' and tipo = 'visita' group by ruta order by count(*) desc limit 10) x),
    'eventos', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select id, ts, tipo, ruta, ip, pais, agente, origen from public.security_events order by ts desc limit 100) x),
    'sesiones', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select u.email, host(s.ip) as ip, s.user_agent as agente, s.created_at as inicio
      from auth.sessions s join auth.users u on u.id = s.user_id order by s.created_at desc limit 20) x),
    'usuarios', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select email, last_sign_in_at as ultimo, raw_app_meta_data ->> 'provider' as via
      from auth.users order by last_sign_in_at desc nulls last limit 50) x),
    'base', jsonb_build_object(
      'mb', round(pg_database_size(current_database()) / 1048576.0, 1),
      'conexiones', (select count(*) from pg_stat_activity where datname = current_database()),
      'tablas', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
      'sin_rls', (select coalesce(jsonb_agg(c.relname), '[]'::jsonb) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
      'mensajes30d', (select count(*) from public.contact_messages where created_at > now() - interval '30 days'))
  );
end $$;
revoke all on function public.security_actividad() from public, anon;
grant execute on function public.security_actividad() to authenticated;
