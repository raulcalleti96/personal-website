-- Empire_Life · Arreglo: no se podía crear una agenda (ni una cuenta nueva).
-- INSERT ... RETURNING comprueba la política de lectura antes de que el trigger añada al creador
-- como miembro, así que el creador debe poder leer su propia fila por ser el owner.
-- Ejecutar una vez en el SQL editor de Supabase.

drop policy if exists "members: select" on public.life_agendas;
create policy "members: select" on public.life_agendas for select to authenticated
  using (owner_id = auth.uid() or public.life_agenda_es_miembro(id));

drop policy if exists "members: select" on public.life_accounts;
create policy "members: select" on public.life_accounts for select to authenticated
  using (owner_id = auth.uid() or public.life_es_miembro(id));
