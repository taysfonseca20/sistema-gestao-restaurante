-- Fase 1: persistência versionada do cadastro, sem movimentações financeiras.
-- Preserva empresas/vínculos existentes. Aplica acesso com MFA e sessão vigente.
create schema if not exists app_privado;
revoke all on schema app_privado from public, anon;
grant usage on schema app_privado to authenticated;

create or replace function app_privado.sessao_segura()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()->>'aal') = 'aal2', false)
    and exists (
      select 1 from auth.sessions s join auth.users u on u.id = s.user_id
      where s.id::text = (select auth.jwt()->>'session_id')
        and s.user_id = (select auth.uid())
        and u.email_confirmed_at is not null
        and (s.not_after is null or s.not_after > now())
    );
$$;
revoke all on function app_privado.sessao_segura() from public, anon;
grant execute on function app_privado.sessao_segura() to authenticated;

-- A consulta não precisa de privilégio elevado: vínculos já têm RLS por usuário.
create or replace function public.minhas_empresas()
returns setof uuid language sql stable security invoker set search_path = ''
as $$
  select empresa_id from public.vinculos where usuario_id = (select auth.uid());
$$;
revoke execute on function public.minhas_empresas() from public, anon;
grant execute on function public.minhas_empresas() to authenticated;

create table public.cadastros_empresa (
  empresa_id uuid primary key references public.empresas(id) on delete restrict,
  dados jsonb not null default '{"versao":2,"empresa":{},"pontos":[],"produtos":[],"operadoras":[],"beneficios":[],"equipamentos":[],"fornecedores":[],"contas":[],"condicoes":[],"setores":[],"preparacao":[]}'::jsonb,
  revisao bigint not null default 0 check (revisao >= 0),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users(id),
  constraint cadastro_formato check ((
    jsonb_typeof(dados) = 'object'
    and dados->>'versao' = '2'
    and jsonb_typeof(dados->'empresa') = 'object'
    and jsonb_typeof(dados->'pontos') = 'array'
    and jsonb_typeof(dados->'produtos') = 'array'
    and jsonb_typeof(dados->'operadoras') = 'array'
    and jsonb_typeof(dados->'beneficios') = 'array'
    and jsonb_typeof(dados->'equipamentos') = 'array'
    and jsonb_typeof(dados->'fornecedores') = 'array'
    and jsonb_typeof(dados->'contas') = 'array'
    and jsonb_typeof(dados->'condicoes') = 'array'
    and jsonb_typeof(dados->'setores') = 'array'
    and jsonb_typeof(dados->'preparacao') = 'array'
    and octet_length(dados::text) <= 1500000
  ) is true)
);
alter table public.cadastros_empresa enable row level security;
alter table public.cadastros_empresa force row level security;
revoke all on public.cadastros_empresa from public, anon, authenticated;
grant select on public.cadastros_empresa to authenticated;
grant update (dados,revisao) on public.cadastros_empresa to authenticated;

-- Operadores não recebem dados empresariais integrais. Acesso granular virá
-- com os módulos operacionais normalizados.
create policy cadastro_leitura on public.cadastros_empresa for select to authenticated
using ((select app_privado.sessao_segura()) and exists (
  select 1 from public.vinculos v where v.empresa_id = cadastros_empresa.empresa_id
  and v.usuario_id = (select auth.uid()) and v.papel in ('dono','administrador','leitor')
));
create policy cadastro_edicao on public.cadastros_empresa for update to authenticated
using ((select app_privado.sessao_segura()) and exists (
  select 1 from public.vinculos v where v.empresa_id = cadastros_empresa.empresa_id
  and v.usuario_id = (select auth.uid()) and v.papel in ('dono','administrador')
))
with check ((select app_privado.sessao_segura()) and exists (
  select 1 from public.vinculos v where v.empresa_id = cadastros_empresa.empresa_id
  and v.usuario_id = (select auth.uid()) and v.papel in ('dono','administrador')
));

create table app_privado.revisoes_cadastro (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id) on delete restrict,
  usuario_id uuid not null,
  revisao_anterior bigint not null,
  dados_anteriores jsonb not null,
  registrada_em timestamptz not null default now()
);
alter table app_privado.revisoes_cadastro enable row level security;
revoke all on app_privado.revisoes_cadastro from public, anon, authenticated;

create or replace function app_privado.antes_editar_cadastro()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not app_privado.sessao_segura() or new.empresa_id <> old.empresa_id
      or new.revisao <> old.revisao+1 then
    raise exception 'Alteração não autorizada ou versão desatualizada' using errcode='42501';
  end if;
  insert into app_privado.revisoes_cadastro(empresa_id,usuario_id,revisao_anterior,dados_anteriores)
  values(old.empresa_id,auth.uid(),old.revisao,old.dados);
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end;
$$;
revoke all on function app_privado.antes_editar_cadastro() from public, anon, authenticated;
create trigger cadastro_guard before update on public.cadastros_empresa
for each row execute function app_privado.antes_editar_cadastro();

-- Inicializar apenas os registros ausentes; nada é sobrescrito.
insert into public.cadastros_empresa(empresa_id) select id from public.empresas on conflict do nothing;

-- A função existente é a única forma de criar empresa e vínculo de dono.
create or replace function public.criar_empresa(p_nome text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare nova uuid;
begin
  if not app_privado.sessao_segura() then
    raise exception 'Verificação em duas etapas necessária' using errcode='42501';
  end if;
  if length(trim(p_nome)) not between 2 and 120 then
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
revoke all on public.empresas, public.vinculos from public, anon, authenticated;
grant select on public.empresas, public.vinculos to authenticated;
-- Ocultar nomes e vínculos também antes de MFA.
create policy empresas_mfa on public.empresas as restrictive for select to authenticated using ((select app_privado.sessao_segura()));
create policy vinculos_mfa on public.vinculos as restrictive for select to authenticated using ((select app_privado.sessao_segura()));
