-- Fase 2A. Migração aditiva. NÃO aplicar antes da homologação.
-- O catálogo da Fase 1 continua sendo a origem dos IDs. Nenhum dado é semeado.
create table public.fechamento_permissoes (
 empresa_id uuid not null, usuario_id uuid not null, ponto_id text not null check(length(ponto_id) between 1 and 100),
 primary key(empresa_id,usuario_id,ponto_id),
 foreign key(empresa_id,usuario_id) references public.vinculos(empresa_id,usuario_id) on delete cascade
);
create table public.fechamentos (
 id uuid primary key default gen_random_uuid(),
 empresa_id uuid not null references public.empresas(id) on delete restrict,
 ponto_id text not null check(length(ponto_id) between 1 and 100),
 data date not null,
 revisao bigint not null default 1 check(revisao>0),
 status text not null check(status in ('rascunho','conferido','concluido')),
 abertura bigint check(abertura between 0 and 10000000000),
 abertura_origem text not null default '' check(length(abertura_origem)<=200),
 contado bigint check(contado between 0 and 10000000000),
 suprimentos bigint not null default 0 check(suprimentos between 0 and 10000000000),
 retiradas bigint not null default 0 check(retiradas between 0 and 10000000000),
 justificativa text not null default '' check(length(justificativa)<=1000),
 vendas_confirmadas boolean not null default false,
 despesas_confirmadas boolean not null default false,
 resumo jsonb not null default '{}'::jsonb,
 atualizado_em timestamptz not null default now(),
 atualizado_por uuid not null,
 unique(empresa_id,ponto_id,data), unique(id,empresa_id,ponto_id)
);
create index fechamento_empresa_data on public.fechamentos(empresa_id,data,ponto_id);
create table public.fechamento_documentos (
 id uuid primary key default gen_random_uuid(),
 fechamento_id uuid not null, empresa_id uuid not null, ponto_id text not null,
 hash text not null check(hash ~ '^[a-f0-9]{64}$'), tipo text not null check(tipo in ('imagem','pdf','docx','xlsx','csv','txt')),
 referencia text not null default '' check(length(referencia)<=200),
 foreign key(fechamento_id,empresa_id,ponto_id) references public.fechamentos(id,empresa_id,ponto_id) on delete restrict,
 unique(empresa_id,ponto_id,hash), unique(fechamento_id,hash)
);
create index fechamento_documentos_fk on public.fechamento_documentos(fechamento_id,empresa_id,ponto_id);
create table public.fechamento_vendas (
 id uuid primary key, fechamento_id uuid not null, empresa_id uuid not null, ponto_id text not null,
 meio text not null check(meio in ('Dinheiro','Pix','Crédito','Débito','Vale-alimentação','Vale-refeição','Benefício','Outro')),
 equipamento_id text, beneficio_id text, operadora text, conta_id text,
 bruto bigint not null check(bruto between 0 and 10000000000),
 desconto bigint not null default 0 check(desconto between 0 and bruto),
 taxa bigint check(taxa between 0 and bruto-desconto),
 taxa_fonte text check(taxa_fonte in ('contrato','comprovante','manual_validada','isento')),
 taxa_bp integer check(taxa_bp between 0 and 10000), condicao_id text, taxa_referencia text check(length(taxa_referencia)<=200),
 juros bigint check(juros between 0 and bruto-desconto), tributo bigint check(tributo between 0 and bruto-desconto),
 tributo_referencia text check(length(tributo_referencia)<=200),
 liquido bigint generated always as (bruto-desconto-taxa-juros-tributo) stored,
 recebido bigint check(recebido between 0 and 10000000000), data_recebimento date, data_prevista date,
 parcelas integer check(parcelas between 1 and 120),
 tipo text not null check(tipo in ('resumo','transacao')),
 doc_hash text, doc_linha text check(length(doc_linha)<=80), referencia text check(length(referencia)<=200),
 constraint venda_liquido check(liquido is null or liquido>=0),
 constraint venda_recebido check(recebido is null or liquido is null or recebido<=liquido),
 constraint venda_doc check((doc_hash is null and doc_linha is null) or (doc_hash is not null and length(trim(doc_linha))>0)),
 foreign key(fechamento_id,empresa_id,ponto_id) references public.fechamentos(id,empresa_id,ponto_id) on delete restrict,
 foreign key(fechamento_id,doc_hash) references public.fechamento_documentos(fechamento_id,hash) on delete restrict,
 unique(fechamento_id,doc_hash,doc_linha)
);
create index fechamento_vendas_fk on public.fechamento_vendas(fechamento_id,empresa_id,ponto_id);
create index fechamento_vendas_doc_fk on public.fechamento_vendas(fechamento_id,doc_hash);
create table public.fechamento_despesas (
 id uuid primary key, fechamento_id uuid not null, empresa_id uuid not null, ponto_id text not null,
 fornecedor_id text, categoria text check(length(categoria)<=120), descricao text not null check(length(trim(descricao)) between 1 and 200),
 natureza text not null check(natureza in ('direta','insumo','compartilhada')),
 valor bigint not null check(valor between 0 and 10000000000), pago bigint not null check(pago between 0 and valor),
 meio text check(meio in ('Dinheiro','Pix','Crédito','Débito','Outro')), conta_id text, data_pagamento date, vencimento date,
 doc_hash text, doc_linha text check(length(doc_linha)<=80), referencia text check(length(referencia)<=200),
 constraint despesa_doc check((doc_hash is null and doc_linha is null) or (doc_hash is not null and length(trim(doc_linha))>0)),
 foreign key(fechamento_id,empresa_id,ponto_id) references public.fechamentos(id,empresa_id,ponto_id) on delete restrict,
 foreign key(fechamento_id,doc_hash) references public.fechamento_documentos(fechamento_id,hash) on delete restrict,
 unique(fechamento_id,doc_hash,doc_linha)
);
create index fechamento_despesas_fk on public.fechamento_despesas(fechamento_id,empresa_id,ponto_id);
create index fechamento_despesas_doc_fk on public.fechamento_despesas(fechamento_id,doc_hash);
create table public.fechamento_produtos (
 id uuid primary key, fechamento_id uuid not null, empresa_id uuid not null,ponto_id text not null,
 produto_id text not null, nome text not null check(length(nome) between 1 and 200),
 quantidade integer not null check(quantidade between 1 and 100000),
 preco bigint not null check(preco between 0 and 10000000000), custo bigint check(custo between 0 and 10000000000),
 foreign key(fechamento_id,empresa_id,ponto_id) references public.fechamentos(id,empresa_id,ponto_id) on delete restrict,
 unique(fechamento_id,produto_id)
);
create index fechamento_produtos_fk on public.fechamento_produtos(fechamento_id,empresa_id,ponto_id);
create table app_privado.revisoes_fechamento (
 id bigint generated always as identity primary key,
 fechamento_id uuid not null references public.fechamentos(id) on delete restrict,
 revisao bigint not null, usuario_id uuid not null, motivo text not null,
 anterior jsonb not null, criada_em timestamptz not null default now(), unique(fechamento_id,revisao)
);
alter table app_privado.revisoes_fechamento enable row level security;
revoke all on app_privado.revisoes_fechamento from public,anon,authenticated;
-- Private helper: membership lookup under least privilege, explicit session check.
create function app_privado.acesso_fechamento(e uuid,p text,escrita boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select app_privado.sessao_segura() and exists(
 select 1 from public.vinculos v where v.empresa_id=e and v.usuario_id=(select auth.uid()) and
 (v.papel in ('dono','administrador') or
  ((not escrita and v.papel in ('leitor','operador') or escrita and v.papel='operador') and
   exists(select 1 from public.fechamento_permissoes q where q.empresa_id=e and q.usuario_id=v.usuario_id and q.ponto_id=p)))
 )
$$;
revoke all on function app_privado.acesso_fechamento(uuid,text,boolean) from public,anon;
grant execute on function app_privado.acesso_fechamento(uuid,text,boolean) to authenticated;
do $$ declare t text;begin
 foreach t in array array['fechamentos','fechamento_vendas','fechamento_despesas','fechamento_documentos','fechamento_produtos','fechamento_permissoes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy leitura_escopo on public.%I for select to authenticated using (app_privado.acesso_fechamento(empresa_id,ponto_id,false))',t);
 end loop;
end $$;
drop policy leitura_escopo on public.fechamento_permissoes;
create policy leitura_permissoes on public.fechamento_permissoes for select to authenticated using (app_privado.acesso_fechamento(empresa_id,ponto_id,false) and (usuario_id=auth.uid() or exists(select 1 from public.vinculos v where v.empresa_id=fechamento_permissoes.empresa_id and v.usuario_id=auth.uid() and v.papel in ('dono','administrador'))));
create index fechamento_vendas_doc_empresa on public.fechamento_vendas(empresa_id,doc_hash,doc_linha) where doc_hash is not null;
create index fechamento_despesas_doc_empresa on public.fechamento_despesas(empresa_id,doc_hash,doc_linha) where doc_hash is not null;
-- Grant point access only via a validated owner/admin transaction; no role can
-- change its own permission by writing a public table directly.
create function app_privado.permitir_ponto(e uuid,u uuid,p text,permitir boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not app_privado.sessao_segura() or not exists(select 1 from public.vinculos where empresa_id=e and usuario_id=auth.uid() and papel in ('dono','administrador')) then raise exception 'Acesso negado' using errcode='42501';end if;
 if not exists(select 1 from public.cadastros_empresa c cross join lateral jsonb_array_elements(c.dados->'pontos') j where c.empresa_id=e and j->>'id'=p and coalesce(j->>'status','')<>'inativo') or not exists(select 1 from public.vinculos where empresa_id=e and usuario_id=u and papel in ('operador','leitor')) then raise exception 'Ponto ou vínculo inválido' using errcode='22023';end if;
 if permitir then insert into public.fechamento_permissoes values(e,u,p) on conflict do nothing;else delete from public.fechamento_permissoes where empresa_id=e and usuario_id=u and ponto_id=p;end if;
end $$;
revoke all on function app_privado.permitir_ponto(uuid,uuid,text,boolean) from public,anon;
grant execute on function app_privado.permitir_ponto(uuid,uuid,text,boolean) to authenticated;
create function public.permitir_ponto_fechamento(p_empresa uuid,p_usuario uuid,p_ponto text,p_permitir boolean) returns void language sql security invoker set search_path='' as $$select app_privado.permitir_ponto(p_empresa,p_usuario,p_ponto,p_permitir)$$;
revoke all on function public.permitir_ponto_fechamento(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.permitir_ponto_fechamento(uuid,uuid,text,boolean) to authenticated;
-- Normalize labels in current catalog; imported catalog preserves the original wording.
create function app_privado.normalizar_fin(t text) returns text language sql immutable set search_path='' as $$select trim(regexp_replace(lower(translate(coalesce(t,''),'ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç','AAAAEEIOOOUUCaaaaeeiooouuc')),'[^a-z0-9]+',' ','g'))$$;
revoke all on function app_privado.normalizar_fin(text) from public,anon,authenticated;
create function app_privado.salvar_fechamento(e uuid,p text,d date,r bigint,j jsonb,acao text,motivo text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare f public.fechamentos%rowtype; cat jsonb; pt jsonb; eq jsonb; ben jsonb; cond jsonb; produto jsonb; x jsonb; oldv public.fechamento_vendas%rowtype; sid uuid; st text; v_resumo jsonb; total record; ds record; ps record; esp bigint; dif bigint; modo text; tx numeric; novo_recebido bigint;
begin
 if not app_privado.acesso_fechamento(e,p,true) then raise exception 'Acesso negado' using errcode='42501';end if;
 if d is null or r is null or r<0 or acao is null or acao not in ('salvar','conferir','concluir','reabrir') or jsonb_typeof(j) is distinct from 'object' or octet_length(j::text)>1000000 or length(coalesce(motivo,''))>1000 then raise exception 'Dados inválidos' using errcode='22023';end if;
 select dados into cat from public.cadastros_empresa where empresa_id=e for share;
 perform pg_advisory_xact_lock(hashtextextended(e::text,91));
 select z into pt from jsonb_array_elements(cat->'pontos') z where z->>'id'=p and coalesce(z->>'status','')<>'inativo';
 if pt is null then raise exception 'Ponto inválido' using errcode='22023';end if;
 select * into f from public.fechamentos where empresa_id=e and ponto_id=p and data=d for update;
 if found then
  if f.revisao<>r then raise exception 'Revisão divergente' using errcode='40001';end if;
  if f.status='concluido' and acao<>'reabrir' then raise exception 'Reabra antes de alterar' using errcode='42501';end if;
  if acao='reabrir' then
   if f.status<>'concluido' or length(trim(coalesce(motivo,'')))<3 or not exists(select 1 from public.vinculos where empresa_id=e and usuario_id=auth.uid() and papel in ('dono','administrador')) then raise exception 'Reabertura não autorizada' using errcode='42501';end if;
  end if;
  insert into app_privado.revisoes_fechamento(fechamento_id,revisao,usuario_id,motivo,anterior) values(f.id,f.revisao,auth.uid(),case when acao='reabrir' then motivo else acao end,jsonb_build_object('cabecalho',to_jsonb(f),'vendas',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from public.fechamento_vendas v where v.fechamento_id=f.id),'despesas',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from public.fechamento_despesas v where v.fechamento_id=f.id),'produtos',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from public.fechamento_produtos v where v.fechamento_id=f.id),'documentos',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from public.fechamento_documentos v where v.fechamento_id=f.id)));
  sid:=f.id;
  if acao='reabrir' then update public.fechamentos set status='rascunho',revisao=r+1,atualizado_em=now(),atualizado_por=auth.uid() where id=sid returning * into f;return to_jsonb(f);end if;
 else
  if r<>0 or acao='reabrir' then raise exception 'Revisão divergente' using errcode='40001';end if;
  insert into public.fechamentos(empresa_id,ponto_id,data,status,atualizado_por) values(e,p,d,'rascunho',auth.uid()) returning id into sid;
 end if;
 -- Arrays bounded, validate all rows before replacing anything.
 foreach modo in array array['vendas','despesas','produtos','documentos'] loop
  if jsonb_typeof(j->modo) is distinct from 'array' or jsonb_array_length(j->modo)>500 then raise exception 'Limite de registros excedido' using errcode='22023';end if;
 end loop;
 for x in select value from jsonb_array_elements(j->'vendas') loop
  eq:=null;ben:=null;cond:=null;oldv:=null;
  select * into oldv from public.fechamento_vendas where fechamento_id=sid and id=(x->>'id')::uuid;
  if nullif(x->>'equipamento_id','') is not null then select a into eq from jsonb_array_elements(cat->'equipamentos') a where a->>'id'=x->>'equipamento_id' and coalesce(a->>'status','')<>'inativo' and app_privado.normalizar_fin(a->>'ponto')<>'' and app_privado.normalizar_fin(a->>'ponto') in (app_privado.normalizar_fin(pt->>'id'),app_privado.normalizar_fin(pt->>'nome'),app_privado.normalizar_fin(pt->>'codigo'));end if;
  if nullif(x->>'beneficio_id','') is not null then select a into ben from jsonb_array_elements(cat->'beneficios') a where a->>'id'=x->>'beneficio_id' and coalesce(a->>'status','')<>'inativo';end if;
  if x->>'meio'='Dinheiro' then
   if nullif(x->>'equipamento_id','') is not null or nullif(x->>'beneficio_id','') is not null or (x->>'taxa')::bigint is distinct from 0 or (x->>'juros')::bigint is distinct from 0 or (x->>'tributo')::bigint is distinct from 0 or (x->>'recebido')::bigint is distinct from ((x->>'bruto')::bigint-(x->>'desconto')::bigint) or (x->>'data_recebimento')::date is distinct from d then raise exception 'Dinheiro inconsistente' using errcode='22023';end if;
  elsif x->>'meio' in ('Benefício','Vale-alimentação','Vale-refeição') then
   if eq is null or ben is null or not exists(select 1 from regexp_split_to_table(coalesce(eq->>'beneficios',''),'[,;/]+') m where app_privado.normalizar_fin(m) in (app_privado.normalizar_fin(ben->>'nome'),app_privado.normalizar_fin(ben->>'codigo'),app_privado.normalizar_fin(ben->>'id'))) then raise exception 'Benefício incompatível' using errcode='22023';end if;
  elsif eq is not null then
   if nullif(x->>'beneficio_id','') is not null or not exists(select 1 from regexp_split_to_table(coalesce(eq->>'modalidades',''),'[,;/]+') m where app_privado.normalizar_fin(m)=app_privado.normalizar_fin(x->>'meio') or app_privado.normalizar_fin(m) like app_privado.normalizar_fin(x->>'meio')||' %') then raise exception 'Modalidade incompatível' using errcode='22023';end if;
  elsif x->>'meio' not in ('Pix','Outro') or nullif(x->>'equipamento_id','') is not null or nullif(x->>'beneficio_id','') is not null then raise exception 'Maquininha inválida' using errcode='22023';end if;
  if nullif(x->>'conta_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'contas') a where a->>'id'=x->>'conta_id' and coalesce(a->>'status','')<>'inativo') then raise exception 'Conta inválida' using errcode='22023';end if;
  if x->>'taxa_fonte'='contrato' then
   if oldv.id is not null and oldv.taxa_fonte='contrato' and oldv.equipamento_id is not distinct from (x->>'equipamento_id') and oldv.beneficio_id is not distinct from (x->>'beneficio_id') and oldv.meio=x->>'meio' and oldv.condicao_id is not distinct from (x->>'condicao_id') and oldv.taxa_bp is not distinct from (x->>'taxa_bp')::int then tx:=oldv.taxa_bp;
   else select a into cond from jsonb_array_elements(cat->'condicoes') a where a->>'id'=x->>'condicao_id' and eq is not null and app_privado.normalizar_fin(a->>'equipamento')<>'' and app_privado.normalizar_fin(a->>'equipamento') in (app_privado.normalizar_fin(eq->>'id'),app_privado.normalizar_fin(eq->>'nome'),app_privado.normalizar_fin(eq->>'codigo')) and (case when ben is null then app_privado.normalizar_fin(a->>'modalidade')=app_privado.normalizar_fin(x->>'meio') else app_privado.normalizar_fin(a->>'modalidade') in (app_privado.normalizar_fin(ben->>'nome'),app_privado.normalizar_fin(ben->>'codigo')) end) and (nullif(a->>'vigenciaInicio','') is null or (a->>'vigenciaInicio')::date<=d) and (nullif(a->>'vigenciaFim','') is null or (a->>'vigenciaFim')::date>=d) and coalesce(a->>'status','')<>'inativo';
    if cond is null or cond->>'taxa' is null then raise exception 'Taxa sem contrato' using errcode='22023';end if;tx:=round((cond->>'taxa')::numeric*100);
   end if;
   if tx is distinct from (x->>'taxa_bp')::numeric or round(((x->>'bruto')::numeric-(x->>'desconto')::numeric)*tx/10000) is distinct from (x->>'taxa')::numeric then raise exception 'Taxa divergente' using errcode='22023';end if;
  elsif x->>'taxa_fonte'='isento' and (x->>'taxa')::bigint is distinct from 0 then raise exception 'Isento inconsistente' using errcode='22023';end if;
  if (x->>'tributo')::bigint>0 and length(trim(coalesce(x->>'tributo_referencia','')))<3 then raise exception 'Retenção sem referência' using errcode='22023';end if;
  if (x->>'recebido')::bigint>0 and ((x->>'data_recebimento')::date>current_date or (x->>'data_recebimento') is null or ((x->>'meio')<>'Dinheiro' and nullif(x->>'conta_id','') is null)) then raise exception 'Recebimento sem conta ou data' using errcode='22023';end if;
 end loop;
 for x in select value from jsonb_array_elements(j->'despesas') loop
  if nullif(x->>'fornecedor_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'fornecedores') a where a->>'id'=x->>'fornecedor_id') then raise exception 'Fornecedor inválido' using errcode='22023';end if;
  if nullif(x->>'conta_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'contas') a where a->>'id'=x->>'conta_id' and coalesce(a->>'status','')<>'inativo') then raise exception 'Conta inválida' using errcode='22023';end if;
  if (x->>'pago')::bigint>0 and ((x->>'data_pagamento')::date>current_date or x->>'data_pagamento' is null or x->>'meio' is null or (x->>'meio'<>'Dinheiro' and nullif(x->>'conta_id','') is null)) then raise exception 'Pagamento sem conta ou data' using errcode='22023';end if;
 end loop;
 for x in select value from jsonb_array_elements(j->'produtos') loop
  if not exists(select 1 from jsonb_array_elements(cat->'produtos') a where a->>'id'=x->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 end loop;
 -- The RPC is the only writer. All replacements occur in one transaction,
 -- with a previous-version audit snapshot. Failure restores the old version.
 delete from public.fechamento_vendas where fechamento_id=sid;
 delete from public.fechamento_despesas where fechamento_id=sid;
 delete from public.fechamento_produtos where fechamento_id=sid;
 delete from public.fechamento_documentos where fechamento_id=sid;
 insert into public.fechamento_documentos(fechamento_id,empresa_id,ponto_id,hash,tipo,referencia)
 select sid,e,p,a.hash,a.tipo,coalesce(a.referencia,'') from jsonb_to_recordset(j->'documentos') a(hash text,tipo text,referencia text);
 insert into public.fechamento_vendas(id,fechamento_id,empresa_id,ponto_id,meio,equipamento_id,beneficio_id,operadora,conta_id,bruto,desconto,taxa,taxa_fonte,taxa_bp,condicao_id,taxa_referencia,juros,tributo,tributo_referencia,recebido,data_recebimento,data_prevista,parcelas,tipo,doc_hash,doc_linha,referencia)
 select a.id,sid,e,p,a.meio,nullif(a.equipamento_id,''),nullif(a.beneficio_id,''),(select z->>'operadora' from jsonb_array_elements(cat->'equipamentos') z where z->>'id'=a.equipamento_id limit 1),nullif(a.conta_id,''),a.bruto,a.desconto,a.taxa,a.taxa_fonte,a.taxa_bp,a.condicao_id,a.taxa_referencia,a.juros,a.tributo,a.tributo_referencia,a.recebido,a.data_recebimento,a.data_prevista,a.parcelas,a.tipo,a.doc_hash,a.doc_linha,a.referencia
 from jsonb_to_recordset(j->'vendas') a(id uuid,meio text,equipamento_id text,beneficio_id text,conta_id text,bruto bigint,desconto bigint,taxa bigint,taxa_fonte text,taxa_bp integer,condicao_id text,taxa_referencia text,juros bigint,tributo bigint,tributo_referencia text,recebido bigint,data_recebimento date,data_prevista date,parcelas integer,tipo text,doc_hash text,doc_linha text,referencia text);
 insert into public.fechamento_despesas(id,fechamento_id,empresa_id,ponto_id,fornecedor_id,categoria,descricao,natureza,valor,pago,meio,conta_id,data_pagamento,vencimento,doc_hash,doc_linha,referencia)
 select a.id,sid,e,p,nullif(a.fornecedor_id,''),a.categoria,a.descricao,a.natureza,a.valor,a.pago,a.meio,nullif(a.conta_id,''),a.data_pagamento,a.vencimento,a.doc_hash,a.doc_linha,a.referencia
 from jsonb_to_recordset(j->'despesas') a(id uuid,fornecedor_id text,categoria text,descricao text,natureza text,valor bigint,pago bigint,meio text,conta_id text,data_pagamento date,vencimento date,doc_hash text,doc_linha text,referencia text);
 insert into public.fechamento_produtos(id,fechamento_id,empresa_id,ponto_id,produto_id,nome,quantidade,preco,custo)
 select a.id,sid,e,p,a.produto_id,(select z->>'nome' from jsonb_array_elements(cat->'produtos') z where z->>'id'=a.produto_id limit 1),a.quantidade,a.preco,a.custo
 from jsonb_to_recordset(j->'produtos') a(id uuid,produto_id text,quantidade integer,preco bigint,custo bigint);
 if exists(select 1 from public.fechamento_vendas a join public.fechamento_vendas b on a.empresa_id=b.empresa_id and a.doc_hash=b.doc_hash and a.doc_linha=b.doc_linha and a.fechamento_id<>b.fechamento_id where a.fechamento_id=sid) or exists(select 1 from public.fechamento_despesas a join public.fechamento_despesas b on a.empresa_id=b.empresa_id and a.doc_hash=b.doc_hash and a.doc_linha=b.doc_linha and a.fechamento_id<>b.fechamento_id where a.fechamento_id=sid) or exists(select 1 from public.fechamento_vendas a join public.fechamento_despesas b on a.empresa_id=b.empresa_id and a.doc_hash=b.doc_hash and a.doc_linha=b.doc_linha where a.fechamento_id=sid or b.fechamento_id=sid) or exists(select 1 from public.fechamento_vendas where fechamento_id=sid group by equipamento_id,meio,beneficio_id having count(*)>1 and bool_or(tipo='resumo')) or exists(select 1 from public.fechamento_vendas v join public.fechamento_despesas w on v.fechamento_id=w.fechamento_id and v.doc_hash=w.doc_hash and v.doc_linha=w.doc_linha where v.fechamento_id=sid) then raise exception 'Origem duplicada' using errcode='22023';end if;
 select coalesce(sum(bruto),0) bruto,coalesce(sum(desconto),0) descontos,coalesce(sum(taxa),0) taxas,coalesce(sum(juros),0) juros,coalesce(sum(tributo),0) tributos,coalesce(sum(liquido),0) liquido,coalesce(sum(recebido) filter(where data_recebimento=d),0) recebido,coalesce(sum(recebido) filter(where data_recebimento=d and meio='Dinheiro'),0) dinheiro,coalesce(sum(recebido) filter(where data_recebimento=d and meio='Pix'),0) pix,coalesce(sum(liquido-recebido),0) receber,count(*) filter(where liquido is null or recebido is null or taxa_fonte is null) incompletos into total from public.fechamento_vendas where fechamento_id=sid;
 select coalesce(sum(valor),0) despesas,coalesce(sum(pago) filter(where data_pagamento=d),0) pagas,coalesce(sum(valor-pago),0) pendentes,coalesce(sum(pago) filter(where data_pagamento=d and meio='Dinheiro'),0) dinheiro,coalesce(sum(valor) filter(where natureza='direta'),0) diretas,coalesce(sum(valor) filter(where natureza='insumo'),0) compras,coalesce(sum(valor) filter(where natureza='compartilhada'),0) compartilhadas,count(*) filter(where pago<valor and vencimento is null) incompletos into ds from public.fechamento_despesas where fechamento_id=sid;
 select count(*) n,count(*) filter(where custo is null) faltam,coalesce(sum(quantidade*preco),0) receita,coalesce(sum(quantidade*custo),0) custo into ps from public.fechamento_produtos where fechamento_id=sid;
 esp:=(j->>'abertura')::bigint+total.dinheiro+coalesce((j->>'suprimentos')::bigint,0)-coalesce((j->>'retiradas')::bigint,0)-ds.dinheiro;dif:=(j->>'contado')::bigint-esp;
 if acao in ('conferir','concluir') and (d>current_date or total.incompletos>0 or ds.incompletos>0 or not coalesce((j->>'vendas_confirmadas')::boolean,false) or not coalesce((j->>'despesas_confirmadas')::boolean,false) or esp is null or dif is null or length(trim(coalesce(j->>'abertura_origem','')))=0 or (dif<>0 and length(trim(coalesce(j->>'justificativa','')))<3)) then raise exception 'Conferência incompleta' using errcode='22023';end if;
 v_resumo:=jsonb_build_object('bruto',total.bruto,'descontos',total.descontos,'taxas',total.taxas,'juros',total.juros,'tributos',total.tributos,'liquido',total.liquido,'recebido',total.recebido,'dinheiro',total.dinheiro,'pix',total.pix,'aReceber',total.receber,'despesas',ds.despesas,'pagas',ds.pagas,'pendentes',ds.pendentes,'despesasDinheiro',ds.dinheiro,'custos',ps.custo,'receitaProdutos',ps.receita,'despesasDiretas',ds.diretas,'compras',ds.compras,'compartilhadas',ds.compartilhadas,'esperado',esp,'diferenca',dif,'incompleto',total.incompletos>0 or ds.incompletos>0,'custosCompletos',ps.n>0 and ps.faltam=0 and ps.receita=total.bruto and total.incompletos=0,'resultadoParcial',case when ps.n>0 and ps.faltam=0 and ps.receita=total.bruto and total.incompletos=0 then total.liquido-ps.custo-ds.diretas else null end);
 st:=case acao when 'concluir' then 'concluido' when 'conferir' then 'conferido' else 'rascunho' end;
 update public.fechamentos set revisao=r+1,status=st,abertura=(j->>'abertura')::bigint,abertura_origem=coalesce(j->>'abertura_origem',''),contado=(j->>'contado')::bigint,suprimentos=coalesce((j->>'suprimentos')::bigint,0),retiradas=coalesce((j->>'retiradas')::bigint,0),justificativa=coalesce(j->>'justificativa',''),vendas_confirmadas=coalesce((j->>'vendas_confirmadas')::boolean,false),despesas_confirmadas=coalesce((j->>'despesas_confirmadas')::boolean,false),resumo=v_resumo,atualizado_em=now(),atualizado_por=auth.uid() where id=sid returning * into f;
 return to_jsonb(f);
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or invalid_datetime_format or datetime_field_overflow then raise exception 'Dados inválidos' using errcode='22023';
end $$;
revoke all on function app_privado.salvar_fechamento(uuid,text,date,bigint,jsonb,text,text) from public,anon;
grant execute on function app_privado.salvar_fechamento(uuid,text,date,bigint,jsonb,text,text) to authenticated;
create function public.salvar_fechamento(p_empresa uuid,p_ponto text,p_data date,p_revisao bigint,p_dados jsonb,p_acao text,p_motivo text default '') returns jsonb language sql security invoker set search_path='' as $$select app_privado.salvar_fechamento(p_empresa,p_ponto,p_data,p_revisao,p_dados,p_acao,p_motivo)$$;
revoke all on function public.salvar_fechamento(uuid,text,date,bigint,jsonb,text,text) from public,anon;
grant execute on function public.salvar_fechamento(uuid,text,date,bigint,jsonb,text,text) to authenticated;

-- Minimal financial catalog for operators/readers scoped to explicit points.
-- Do not include CNPJ, addresses, bank numbers, contacts, private history or brand files.
create function app_privado.catalogo_operacional(e uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare cat jsonb; pts jsonb; eqs jsonb; result jsonb;
begin
 if not app_privado.sessao_segura() or not exists(select 1 from public.vinculos where empresa_id=e and usuario_id=auth.uid()) then raise exception 'Acesso negado' using errcode='42501';end if;
 select dados into cat from public.cadastros_empresa where empresa_id=e;
 select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','codigo',a->'codigo','status',a->'status')),'[]') into pts
 from jsonb_array_elements(coalesce(cat->'pontos','[]')) a where coalesce(a->>'status','')<>'inativo' and app_privado.acesso_fechamento(e,a->>'id',false);
 select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','codigo',a->'codigo','ponto',a->'ponto','modalidades',a->'modalidades','beneficios',a->'beneficios','operadora',a->'operadora','status',a->'status')),'[]') into eqs
 from jsonb_array_elements(coalesce(cat->'equipamentos','[]')) a where exists(select 1 from jsonb_array_elements(pts) p where app_privado.normalizar_fin(a->>'ponto')<>'' and app_privado.normalizar_fin(a->>'ponto') in (app_privado.normalizar_fin(p->>'id'),app_privado.normalizar_fin(p->>'nome'),app_privado.normalizar_fin(p->>'codigo')));
 result:=jsonb_build_object('versao',2,'pontos',pts,'equipamentos',eqs,'empresa',jsonb_build_object('nomeFantasia',cat->'empresa'->'nomeFantasia'));
 if jsonb_array_length(pts)=0 then return result;end if;
 return result||jsonb_build_object(
 'produtos',(select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','precoCentavos',a->'precoCentavos','custoCentavos',a->'custoCentavos','status',a->'status')),'[]') from jsonb_array_elements(coalesce(cat->'produtos','[]')) a),
 'beneficios',(select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','codigo',a->'codigo','status',a->'status')),'[]') from jsonb_array_elements(coalesce(cat->'beneficios','[]')) a),
 'contas',(select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','status',a->'status')),'[]') from jsonb_array_elements(coalesce(cat->'contas','[]')) a),
 'fornecedores',(select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','status',a->'status')),'[]') from jsonb_array_elements(coalesce(cat->'fornecedores','[]')) a),
 'condicoes',(select coalesce(jsonb_agg(jsonb_build_object('id',a->'id','nome',a->'nome','equipamento',a->'equipamento','modalidade',a->'modalidade','taxa',a->'taxa','vigenciaInicio',a->'vigenciaInicio','vigenciaFim',a->'vigenciaFim','status',a->'status')),'[]') from jsonb_array_elements(coalesce(cat->'condicoes','[]')) a where exists(select 1 from jsonb_array_elements(eqs) z where app_privado.normalizar_fin(a->>'equipamento')<>'' and app_privado.normalizar_fin(a->>'equipamento') in (app_privado.normalizar_fin(z->>'id'),app_privado.normalizar_fin(z->>'nome'),app_privado.normalizar_fin(z->>'codigo')))));
end $$;
revoke all on function app_privado.catalogo_operacional(uuid) from public,anon;
grant execute on function app_privado.catalogo_operacional(uuid) to authenticated;
create function public.catalogo_operacional(p_empresa uuid) returns jsonb language sql stable security invoker set search_path='' as $$select app_privado.catalogo_operacional(p_empresa)$$;
revoke all on function public.catalogo_operacional(uuid) from public,anon;
grant execute on function public.catalogo_operacional(uuid) to authenticated;
