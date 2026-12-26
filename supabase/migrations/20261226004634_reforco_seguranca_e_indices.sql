-- Restringe o ponto de entrada privilegiado ao esquema interno e otimiza consultas RLS.
-- Sem mudanças no login, permissões, dados de cadastro ou interface.
create or replace function app_privado.criar_empresa_interna(p_nome text)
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
revoke all on function app_privado.criar_empresa_interna(text) from public, anon;
grant execute on function app_privado.criar_empresa_interna(text) to authenticated;
create or replace function public.criar_empresa(p_nome text)
returns uuid language sql security invoker set search_path = ''
as $$ select app_privado.criar_empresa_interna(p_nome); $$;
revoke all on function public.criar_empresa(text) from public, anon;
grant execute on function public.criar_empresa(text) to authenticated;

create index if not exists revisoes_cadastro_empresa_id_idx on app_privado.revisoes_cadastro(empresa_id);
create index if not exists cadastros_empresa_atualizado_por_idx on public.cadastros_empresa(atualizado_por);
create index if not exists vinculos_usuario_id_idx on public.vinculos(usuario_id);
alter policy "ver meus vínculos" on public.vinculos to authenticated using (usuario_id=(select auth.uid()));
