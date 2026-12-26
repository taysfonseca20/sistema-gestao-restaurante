-- Executar APENAS em banco descartável de homologação, antes das migrações.
-- Reconstrução DDL das duas tabelas que já existiam antes da Fase 1.
create table public.empresas(id uuid primary key default gen_random_uuid(),nome text not null check(length(trim(nome)) between 2 and 120),criada_em timestamptz not null default now());
create table public.vinculos(empresa_id uuid not null references public.empresas(id) on delete cascade,usuario_id uuid not null references auth.users(id) on delete cascade,papel text not null check(papel in ('dono','administrador','operador','leitor')),criado_em timestamptz not null default now(),primary key(empresa_id,usuario_id));
alter table public.empresas enable row level security;
alter table public.vinculos enable row level security;
create function public.minhas_empresas() returns setof uuid language sql stable security invoker set search_path='' as $$select empresa_id from public.vinculos where usuario_id=(select auth.uid())$$;
create policy "ver minhas empresas" on public.empresas for select to authenticated using(id in (select public.minhas_empresas()));
create policy "ver meus vínculos" on public.vinculos for select to authenticated using(usuario_id=(select auth.uid()));
