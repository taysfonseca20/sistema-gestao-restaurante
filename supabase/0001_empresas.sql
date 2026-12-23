-- 0001: empresas, vínculos de usuário e regras de acesso (RLS).
-- Rodar no SQL Editor do projeto gestao-restaurante, uma única vez.

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  criada_em timestamptz not null default now()
);

create table public.vinculos (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('dono', 'administrador', 'operador', 'leitor')),
  criado_em timestamptz not null default now(),
  primary key (empresa_id, usuario_id)
);

alter table public.empresas enable row level security;
alter table public.vinculos enable row level security;

-- Empresas em que o usuário logado tem vínculo.
create or replace function public.minhas_empresas()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select empresa_id from public.vinculos where usuario_id = auth.uid();
$$;

-- Cria a empresa e torna quem criou o dono dela, na mesma operação.
create or replace function public.criar_empresa(p_nome text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  nova uuid;
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  insert into public.empresas (nome) values (trim(p_nome)) returning id into nova;
  insert into public.vinculos (empresa_id, usuario_id, papel) values (nova, auth.uid(), 'dono');
  return nova;
end;
$$;

-- Políticas: cada usuário só enxerga o que é seu.
create policy "ver minhas empresas" on public.empresas
  for select to authenticated
  using (id in (select public.minhas_empresas()));

create policy "ver meus vínculos" on public.vinculos
  for select to authenticated
  using (usuario_id = auth.uid());

-- Sem política de insert/update/delete direta: tudo passa pelas funções acima.
revoke all on public.empresas from anon;
revoke all on public.vinculos from anon;
revoke execute on function public.criar_empresa(text) from anon, public;
revoke execute on function public.minhas_empresas() from anon, public;
grant execute on function public.criar_empresa(text) to authenticated;
grant execute on function public.minhas_empresas() to authenticated;
