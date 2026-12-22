-- Empire · Seguridad: actividad de varios sitios. Ejecutar una vez, después de security_activity.sql.
alter table public.security_events add column if not exists sitio text not null default 'raulnextech.com';
create index if not exists security_events_sitio on public.security_events (sitio, ts desc);

drop function if exists public.security_actividad();
drop function if exists public.security_actividad(text);
create function public.security_actividad(p_sitio text default 'raulnextech.com') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  propio boolean := p_sitio = 'raulnextech.com';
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
      ) from public.security_events where sitio = p_sitio and ts > now() - interval '7 days'),
    'ips', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select ip, max(pais) as pais, count(*) as n, max(ts) as ultima from public.security_events
      where sitio = p_sitio and ts > now() - interval '7 days' and ip <> '' group by ip order by count(*) desc limit 10) x),
    'rutas', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select ruta, count(*) as n from public.security_events
      where sitio = p_sitio and ts > now() - interval '7 days' and tipo = 'visita' group by ruta order by count(*) desc limit 10) x),
    'eventos', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select id, ts, tipo, ruta, ip, pais, agente, origen from public.security_events where sitio = p_sitio order by ts desc limit 100) x),
    'sesiones', case when propio then (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select u.email, host(s.ip) as ip, s.user_agent as agente, s.created_at as inicio
      from auth.sessions s join auth.users u on u.id = s.user_id order by s.created_at desc limit 20) x) end,
    'usuarios', case when propio then (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select email, last_sign_in_at as ultimo, raw_app_meta_data ->> 'provider' as via
      from auth.users order by last_sign_in_at desc nulls last limit 50) x) end,
    'base', case when propio then jsonb_build_object(
      'mb', round(pg_database_size(current_database()) / 1048576.0, 1),
      'conexiones', (select count(*) from pg_stat_activity where datname = current_database()),
      'tablas', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
      'sin_rls', (select coalesce(jsonb_agg(c.relname), '[]'::jsonb) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
      'mensajes30d', (select count(*) from public.contact_messages where created_at > now() - interval '30 days')) end
  );
end $$;
revoke all on function public.security_actividad(text) from public, anon;
grant execute on function public.security_actividad(text) to authenticated;
