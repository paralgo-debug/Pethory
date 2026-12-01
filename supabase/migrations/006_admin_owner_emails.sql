-- =====================================================================
-- Pethory - 006_admin_owner_emails.sql
-- Função que devolve o e-mail de LOGIN dos donos dos pet shops, SOMENTE ao superadmin.
-- (establishments.email é só o e-mail de contato; o de login fica em auth.users.)
--
-- Como rodar: cole este arquivo inteiro no SQL Editor do Supabase e execute de uma vez.
-- Pode ser rodado mais de uma vez (create or replace). Não altera tabelas nem outras migrações.
-- Depende de public.is_superadmin() e public.establishments (migrações 001 e 002).
-- =====================================================================

create or replace function public.admin_establishment_owner_emails()
returns table (
  establishment_id uuid,
  owner_email text,
  last_sign_in_at timestamptz
)
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if not public.is_superadmin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select e.id, u.email::text, u.last_sign_in_at
    from public.establishments e
    join auth.users u on u.id = e.owner_user_id;
end;
$$;

revoke all on function public.admin_establishment_owner_emails() from public, anon, authenticated;
grant execute on function public.admin_establishment_owner_emails() to authenticated;

comment on function public.admin_establishment_owner_emails() is
  'Superadmin: e-mail de login e último acesso dos donos dos pet shops. Outros usuários recebem erro forbidden.';

-- Pede ao PostgREST para recarregar a lista de funções (evita esperar o cache).
notify pgrst, 'reload schema';
