-- Acesso por e-mail confirmado e senha; aplicativo autenticador não é exigido.
-- Mantém as políticas RLS, papéis, restrição a sessões válidas e auditoria existentes.
create or replace function app_privado.sessao_segura()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()->>'aal') in ('aal1','aal2'), false)
    and exists (
      select 1 from auth.sessions s join auth.users u on u.id = s.user_id
      where s.id::text = (select auth.jwt()->>'session_id')
        and s.user_id = (select auth.uid())
        and u.email_confirmed_at is not null
        and u.is_anonymous = false
        and u.deleted_at is null
        and (u.banned_until is null or u.banned_until <= now())
        and (s.not_after is null or s.not_after > now())
    );
$$;
revoke all on function app_privado.sessao_segura() from public, anon;
grant execute on function app_privado.sessao_segura() to authenticated;

create or replace function public.criar_empresa(p_nome text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare nova uuid;
begin
  if not app_privado.sessao_segura() then
    raise exception 'Sessão válida e e-mail confirmado necessários' using errcode='42501';
  end if;
  if p_nome is null or length(trim(p_nome)) not between 2 and 120 then
    raise exception 'Nome inválido';
  end if;
  insert into public.empresas(nome) values(trim(p_nome)) returning id into nova;
  insert into public.vinculos(empresa_id,usuario_id,papel) values(nova,auth.uid(),'dono');
  insert into public.cadastros_empresa(empresa_id) values(nova);
  return nova;
end;
$$;
revoke execute on function public.criar_empresa(text) from public, anon;
grant execute on function public.criar_empresa(text) to authenticated;
