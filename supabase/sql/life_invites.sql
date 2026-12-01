-- Empire_Life · Invitations to a shared account for people who do not have a user yet.
-- Run once in the Supabase dashboard (SQL editor), after life_accounts.sql.
-- The owner invites an e-mail; when that person signs in (Google or e-mail) with the SAME verified
-- address, the app claims the invitation and the account appears for them. Nothing is created for
-- them in advance.

create table if not exists public.life_invites (
  account_id uuid not null references public.life_accounts (id) on delete cascade,
  email text not null,
  rol text not null default 'editor' check (rol = 'editor'),
  created_at timestamptz not null default now(),
  primary key (account_id, email)
);
alter table public.life_invites enable row level security;
create policy "owner: select invites" on public.life_invites for select to authenticated using (public.life_es_owner(account_id));
create policy "owner: delete invites" on public.life_invites for delete to authenticated using (public.life_es_owner(account_id));
-- inserts go through the life-share function (service role)

-- Called by the app on every start: turns pending invitations for MY verified e-mail into memberships.
create or replace function public.life_reclamar_invitaciones() returns integer
language plpgsql security definer set search_path = public as $$
declare
  correo text;
  n integer;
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
  return n;
end $$;
revoke all on function public.life_reclamar_invitaciones() from public, anon;
grant execute on function public.life_reclamar_invitaciones() to authenticated;
