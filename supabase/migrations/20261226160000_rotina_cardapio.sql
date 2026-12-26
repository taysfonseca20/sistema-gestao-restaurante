-- Fase 2B. Aditiva; não aplicar em produção sem os gates. Somente dados confirmados são indicadores.
create table public.rotina_registros(
 empresa_id uuid not null references public.empresas(id) on delete restrict,
 id uuid not null, ponto_id text not null check(length(ponto_id) between 1 and 100), data date not null,
 tipo text not null check(tipo in ('cardapio','compra','producao','sobra','preco','planejamento')),
 status text not null check(status in ('rascunho','confirmado','cancelado')),
 revisao bigint not null check(revisao>0), dados jsonb not null check(jsonb_typeof(dados)='object' and octet_length(dados::text)<=150000),
 resumo jsonb not null default '{}', hash_doc text check(hash_doc is null or hash_doc ~ '^[0-9a-f]{64}$'),
 chave_nota text, despesa_id uuid references public.fechamento_despesas(id) deferrable initially deferred,
 atualizado_em timestamptz not null default now(), atualizado_por uuid not null,
 primary key(empresa_id,id),
 check(ponto_id<>'*' or tipo in ('cardapio','preco')),check(tipo='compra' or (hash_doc is null and chave_nota is null and despesa_id is null))
);
create index rotina_dia on public.rotina_registros(empresa_id,data,ponto_id,tipo);
create index rotina_tipo on public.rotina_registros(empresa_id,tipo,data desc);
create unique index rotina_nota_hash on public.rotina_registros(empresa_id,hash_doc) where hash_doc is not null;
create unique index rotina_nota_chave on public.rotina_registros(empresa_id,chave_nota) where chave_nota is not null;
create unique index rotina_despesa on public.rotina_registros(despesa_id) where despesa_id is not null;
create unique index rotina_cardapio_dia on public.rotina_registros(empresa_id,ponto_id,data) where tipo='cardapio' and status<>'cancelado';
create unique index rotina_preco_dia on public.rotina_registros(empresa_id,ponto_id,data,(dados->>'produto_id')) where tipo='preco' and status<>'cancelado';
create table app_privado.revisoes_rotina(
 empresa_id uuid not null,id uuid not null,revisao bigint not null,anterior jsonb not null,
 motivo text not null,usuario_id uuid not null,criada_em timestamptz not null default now(),
 primary key(empresa_id,id,revisao),foreign key(empresa_id,id) references public.rotina_registros(empresa_id,id) on delete restrict
);
alter table app_privado.revisoes_rotina enable row level security;
revoke all on app_privado.revisoes_rotina from public,anon,authenticated;
create function app_privado.acesso_rotina(e uuid,p text,t text,escrita boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select case when p<>'*' then app_privado.acesso_fechamento(e,p,escrita)
 when t in ('cardapio','preco') then app_privado.sessao_segura() and exists(
 select 1 from public.vinculos v where v.empresa_id=e and v.usuario_id=auth.uid() and
 (v.papel in ('dono','administrador') or (not escrita and v.papel in ('operador','leitor') and exists(
 select 1 from public.fechamento_permissoes f where f.empresa_id=e and f.usuario_id=v.usuario_id))))
 else false end
$$;
revoke all on function app_privado.acesso_rotina(uuid,text,text,boolean) from public,anon;
grant execute on function app_privado.acesso_rotina(uuid,text,text,boolean) to authenticated;
alter table public.rotina_registros enable row level security;
revoke all on public.rotina_registros from public,anon,authenticated;
grant select on public.rotina_registros to authenticated;
create policy rotina_leitura on public.rotina_registros for select to authenticated using(app_privado.acesso_rotina(empresa_id,ponto_id,tipo,false));
-- Validadores fechados; nenhum campo externo passa de forma irrestrita.
create function app_privado.rotina_campos(j jsonb,permitidos text[]) returns boolean
language sql immutable set search_path='' as $$select jsonb_typeof(j)='object' and not exists(select 1 from jsonb_object_keys(j) k where not(k=any(permitidos)))$$;
create function app_privado.rotina_num(j jsonb,k text,lo bigint,hi bigint) returns bigint
language plpgsql immutable set search_path='' as $$
declare n numeric;begin
 if jsonb_typeof(j->k) is distinct from 'number' then raise exception 'Campo numérico obrigatório: %',k using errcode='22023';end if;
 n:=(j->>k)::numeric;if n<>trunc(n) or n<lo or n>hi then raise exception 'Valor fora dos limites: %',k using errcode='22023';end if;return n::bigint;
end $$;
create function app_privado.rotina_texto(j jsonb,k text,lim integer,obrig boolean default false) returns text
language plpgsql immutable set search_path='' as $$
declare v text;begin
 if j->k is null or j->k='null'::jsonb then v:='';elsif jsonb_typeof(j->k)='string' then v:=trim(j->>k);else raise exception 'Texto inválido: %',k using errcode='22023';end if;
 if length(v)>lim or (obrig and length(v)=0) then raise exception 'Confira campo: %',k using errcode='22023';end if;return v;
end $$;
create function app_privado.rotina_array(j jsonb,k text,lim integer) returns jsonb
language plpgsql immutable set search_path='' as $$begin if jsonb_typeof(j->k) is distinct from 'array' or jsonb_array_length(j->k)>lim then raise exception 'Lista inválida: %',k using errcode='22023';end if;return j->k;end$$;
create function app_privado.rotina_base(q bigint,u text,f bigint default 1) returns jsonb
language plpgsql immutable set search_path='' as $$
declare b text;m bigint;begin
 if q is null or q<0 or q>10000000000 or f is null or f<1 or f>100000 then raise exception 'Quantidade inválida' using errcode='22023';end if;
 case u when 'kg' then b:='g';m:=1000;when 'g' then b:='g';m:=1;when 'L' then b:='mL';m:=1000;when 'mL' then b:='mL';m:=1;when 'un' then b:='un';m:=1;when 'fardo' then b:='un';m:=f;when 'caixa' then b:='un';m:=f;when 'porção' then b:='porção';m:=1;else raise exception 'Unidade inválida' using errcode='22023';end case;
 return jsonb_build_object('q',q*m,'u',b);
end$$;
revoke all on function app_privado.rotina_campos(jsonb,text[]),app_privado.rotina_num(jsonb,text,bigint,bigint),app_privado.rotina_texto(jsonb,text,integer,boolean),app_privado.rotina_array(jsonb,text,integer),app_privado.rotina_base(bigint,text,bigint) from public,anon,authenticated;
-- Extração de dados da nota/produção: centavos inteiros e alocação proporcional cumulativa.
create function app_privado.rotina_compra(j jsonb,cat jsonb,confirmar boolean) returns jsonb
language plpgsql set search_path='' as $$
declare x jsonb;b jsonb;res jsonb:='[]';s bigint:=0;v bigint;desc_l bigint;q bigint;f bigint;des bigint;frete bigint;total bigint;pago bigint;ac bigint:=0;prevd bigint:=0;prevf bigint:=0;nd bigint;nf bigint;c bigint;
begin
 if not app_privado.rotina_campos(j,array['fornecedor_id','numero','itens','desconto','frete','total','pago','meio','conta_id','data_pagamento','vencimento','origem','texto_origem','tipo_doc']) then raise exception 'Campos de compra inválidos' using errcode='22023';end if;
 perform app_privado.rotina_texto(j,'origem',200,false);perform app_privado.rotina_texto(j,'texto_origem',3000,false);
 for x in select value from jsonb_array_elements(app_privado.rotina_array(j,'itens',100)) loop
 if not app_privado.rotina_campos(x,array['id','nome','produto_id','quantidade_mil','unidade','embalagem','valor_bruto','desconto','preco_unitario']) then raise exception 'Campos de item inválidos' using errcode='22023';end if;
 perform app_privado.rotina_texto(x,'id',80,true);perform app_privado.rotina_texto(x,'nome',200,confirmar);
 if nullif(x->>'produto_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'produtos') z where z->>'id'=x->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 if confirmar then q:=app_privado.rotina_num(x,'quantidade_mil',1,10000000000);f:=app_privado.rotina_num(x,'embalagem',1,100000);b:=app_privado.rotina_base(q,x->>'unidade',f);v:=app_privado.rotina_num(x,'valor_bruto',0,10000000000);desc_l:=app_privado.rotina_num(x,'desconto',0,v);s:=s+v-desc_l;end if;
 end loop;
 if not confirmar then return '{}'::jsonb;end if;
 if jsonb_array_length(j->'itens')=0 or (select count(*) from jsonb_array_elements(j->'itens'))<>(select count(distinct z.value->>'id') from jsonb_array_elements(j->'itens') z(value)) then raise exception 'Itens vazios ou duplicados' using errcode='22023';end if;
 if not exists(select 1 from jsonb_array_elements(cat->'fornecedores') z where z->>'id'=j->>'fornecedor_id') then raise exception 'Fornecedor inválido' using errcode='22023';end if;
 perform app_privado.rotina_texto(j,'numero',120,true);des:=app_privado.rotina_num(j,'desconto',0,s);frete:=app_privado.rotina_num(j,'frete',0,10000000000);total:=app_privado.rotina_num(j,'total',0,10000000000);pago:=app_privado.rotina_num(j,'pago',0,total);
 if total<>s-des+frete or (s=0 and frete>0) then raise exception 'Total impresso divergente' using errcode='22023';end if;
 if nullif(j->>'conta_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'contas') z where z->>'id'=j->>'conta_id' and coalesce(z->>'status','')<>'inativo') then raise exception 'Conta inválida' using errcode='22023';end if;
 if pago>0 and (coalesce(j->>'meio','') not in ('Dinheiro','Pix','Crédito','Débito','Outro') or nullif(j->>'data_pagamento','') is null or (j->>'data_pagamento')::date>current_date or (j->>'meio'<>'Dinheiro' and nullif(j->>'conta_id','') is null)) then raise exception 'Pagamento incompleto' using errcode='22023';end if;
 if pago<total and nullif(j->>'vencimento','') is null then raise exception 'Informe vencimento' using errcode='22023';end if;
 if nullif(j->>'vencimento','') is not null then perform (j->>'vencimento')::date;end if;
 for x in select value from jsonb_array_elements(j->'itens') loop
 b:=app_privado.rotina_base((x->>'quantidade_mil')::bigint,x->>'unidade',(x->>'embalagem')::bigint);v:=(x->>'valor_bruto')::bigint-(x->>'desconto')::bigint;ac:=ac+v;
 nd:=case when s=0 then 0 else round(ac::numeric*des/s)::bigint end;nf:=case when s=0 then 0 else round(ac::numeric*frete/s)::bigint end;c:=v-(nd-prevd)+(nf-prevf);prevd:=nd;prevf:=nf;
 res:=res||jsonb_build_array(jsonb_build_object('id',x->>'id','nome',x->>'nome','produto_id',nullif(x->>'produto_id',''),'quantidade_base_mil',(b->>'q')::bigint,'unidade_base',b->>'u','custo_total',c,'custo_unitario',round(c::numeric*1000/(b->>'q')::numeric)::bigint));
 end loop;
 return jsonb_build_object('total',total,'pago',pago,'pendente',total-pago,'itens',res);
end$$;
revoke all on function app_privado.rotina_compra(jsonb,jsonb,boolean) from public,anon,authenticated;
create function app_privado.rotina_resumo(e uuid,p text,d date,t text,j jsonb,cat jsonb,ok boolean,registro uuid) returns jsonb
language plpgsql set search_path='' as $$
declare x jsonb;k jsonb;b jsonb;pc public.rotina_registros%rowtype;res jsonb:='[]';ings jsonb;dist jsonb;q bigint;perda bigint;sumq bigint:=0;c bigint:=0;cx bigint;qual text:='confirmado';ac bigint:=0;prev bigint:=0;v bigint;n bigint;nome text;
begin
 if t='compra' then return app_privado.rotina_compra(j,cat,ok);end if;
 if t='cardapio' then
 if not app_privado.rotina_campos(j,array['itens','origem','texto_origem','observacao']) then raise exception 'Campos cardápio inválidos' using errcode='22023';end if;
 perform app_privado.rotina_texto(j,'origem',200,false);perform app_privado.rotina_texto(j,'texto_origem',3000,false);perform app_privado.rotina_texto(j,'observacao',1000,false);
 for x in select value from jsonb_array_elements(app_privado.rotina_array(j,'itens',100)) loop
 if not app_privado.rotina_campos(x,array['id','nome','categoria','familia','tamanho','produto_id','proteina','arroz','feijao','salada','acompanhamento','adicionais','bebidas','porcao','preco_centavos','produzido_mil','vendido_mil','substituicao']) then raise exception 'Item de cardápio inválido' using errcode='22023';end if;
 perform app_privado.rotina_texto(x,'nome',200,ok);if nullif(x->>'produto_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'produtos') z where z->>'id'=x->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 if x->'preco_centavos' is not null and x->'preco_centavos'<>'null'::jsonb then perform app_privado.rotina_num(x,'preco_centavos',0,10000000000);end if;
 end loop;if ok and jsonb_array_length(j->'itens')=0 then raise exception 'Cardápio vazio' using errcode='22023';end if;return jsonb_build_object('itens',jsonb_array_length(j->'itens'));
 elsif t='preco' then
 if not app_privado.rotina_campos(j,array['produto_id','nome','categoria','variante','marca','unidade','embalagem','preco_centavos','custo_centavos','origem','qualidade']) then raise exception 'Campos preço inválidos' using errcode='22023';end if;
 if ok then
 if not exists(select 1 from jsonb_array_elements(cat->'produtos') z where z->>'id'=j->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 perform app_privado.rotina_texto(j,'nome',200,true);perform app_privado.rotina_texto(j,'origem',200,true);perform app_privado.rotina_base(1000,j->>'unidade',app_privado.rotina_num(j,'embalagem',1,100000));v:=app_privado.rotina_num(j,'preco_centavos',0,10000000000);
 if j->'custo_centavos' is null or j->'custo_centavos'='null'::jsonb then return jsonb_build_object('preco',v,'custo',null,'margem',null,'qualidade','ausente');end if;
 cx:=app_privado.rotina_num(j,'custo_centavos',0,10000000000);if coalesce(j->>'qualidade','') not in ('confirmado','estimado') then raise exception 'Origem do custo incompleta' using errcode='22023';end if;
 return jsonb_build_object('preco',v,'custo',cx,'margem',v-cx,'qualidade',j->>'qualidade');end if;
 elsif t='producao' then
 if not app_privado.rotina_campos(j,array['produto_id','nome','lote','estado','unidade','produzido_mil','perda_mil','rendimento','ingredientes','distribuicoes','observacao']) then raise exception 'Campos produção inválidos' using errcode='22023';end if;
 ings:=app_privado.rotina_array(j,'ingredientes',100);dist:=app_privado.rotina_array(j,'distribuicoes',100);
 if not ok then return '{}'::jsonb;end if;
 perform app_privado.rotina_texto(j,'nome',200,true);perform app_privado.rotina_texto(j,'lote',120,true);
 if coalesce(j->>'estado','') not in ('cru','preparado') or j->>'unidade' in ('fardo','caixa') then raise exception 'Estado/unidade inválida' using errcode='22023';end if;
 if nullif(j->>'produto_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'produtos') z where z->>'id'=j->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 q:=app_privado.rotina_num(j,'produzido_mil',1,10000000000);perda:=app_privado.rotina_num(j,'perda_mil',0,q);perform app_privado.rotina_base(q,j->>'unidade',1);
 if jsonb_array_length(ings)=0 then qual:='ausente';end if;
 for x in select value from jsonb_array_elements(ings) loop
 if not app_privado.rotina_campos(x,array['id','nome','produto_id','estado','quantidade_mil','unidade','custo_centavos','qualidade','origem','compra_id','item_id']) then raise exception 'Ingrediente inválido' using errcode='22023';end if;
 perform app_privado.rotina_texto(x,'nome',200,true);b:=app_privado.rotina_base(app_privado.rotina_num(x,'quantidade_mil',1,10000000000),x->>'unidade',1);
 if x->>'estado' not in ('cru','preparado') or coalesce(x->>'qualidade','') not in ('confirmado','estimado','ausente') then raise exception 'Classificação de ingrediente inválida' using errcode='22023';end if;
 if x->>'qualidade'='ausente' then qual:='ausente';continue;end if;
 perform app_privado.rotina_texto(x,'origem',200,true);cx:=app_privado.rotina_num(x,'custo_centavos',0,10000000000);
 if nullif(x->>'compra_id','') is not null then
 select * into pc from public.rotina_registros rr where rr.empresa_id=e and rr.id=(x->>'compra_id')::uuid and rr.tipo='compra' and rr.status='confirmado' and rr.data<=d and app_privado.acesso_rotina(e,rr.ponto_id,rr.tipo,false);
 select z into k from jsonb_array_elements(coalesce(pc.resumo->'itens','[]')) z where z->>'id'=x->>'item_id';
 if pc.id is null or k is null or k->>'unidade_base'<>b->>'u' or (b->>'q')::bigint>(k->>'quantidade_base_mil')::bigint or cx<>round((k->>'custo_total')::numeric*(b->>'q')::numeric/(k->>'quantidade_base_mil')::numeric)::bigint then raise exception 'Custo de compra divergente' using errcode='22023';end if;
 -- Mesmo lote de compra não pode ser consumido além da quantidade registrada, inclusive outras produções.
 select coalesce(sum((app_privado.rotina_base((z->>'quantidade_mil')::bigint,z->>'unidade',1)->>'q')::bigint),0) into n from public.rotina_registros rr cross join lateral jsonb_array_elements(rr.dados->'ingredientes') z where rr.empresa_id=e and rr.tipo='producao' and rr.status='confirmado' and rr.id<>registro and z->>'compra_id'=x->>'compra_id' and z->>'item_id'=x->>'item_id';
 select n+coalesce(sum((app_privado.rotina_base((z->>'quantidade_mil')::bigint,z->>'unidade',1)->>'q')::bigint),0) into n from jsonb_array_elements(ings) z where z->>'compra_id'=x->>'compra_id' and z->>'item_id'=x->>'item_id';
 if n>(k->>'quantidade_base_mil')::bigint then raise exception 'Consumo excede lote de compra' using errcode='22023';end if;
 end if;
 c:=c+cx;if qual<>'ausente' and x->>'qualidade'='estimado' then qual:='estimado';end if;
 end loop;
 if qual='ausente' then c:=null;end if;
 if (select count(*) from jsonb_array_elements(dist))<>(select count(distinct z->>'ponto_id') from jsonb_array_elements(dist) z) then raise exception 'Destino repetido' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(dist) loop
 if not app_privado.rotina_campos(x,array['ponto_id','quantidade_mil']) or not app_privado.acesso_fechamento(e,x->>'ponto_id',true) or not exists(select 1 from jsonb_array_elements(cat->'pontos') z where z->>'id'=x->>'ponto_id' and coalesce(z->>'status','')<>'inativo') then raise exception 'Destino sem acesso' using errcode='42501';end if;
 v:=app_privado.rotina_num(x,'quantidade_mil',1,q);sumq:=sumq+v;if sumq+perda>q then raise exception 'Distribuição excede produção' using errcode='22023';end if;
 ac:=ac+v;cx:=round(c::numeric*ac/q)::bigint;res:=res||jsonb_build_array(x||jsonb_build_object('custo',cx-prev));prev:=cx;
 end loop;
 return jsonb_build_object('custo',c,'qualidade',qual,'distribuido_mil',sumq,'saldo_mil',q-sumq-perda,'perda_custo',round(c::numeric*(sumq+perda)/q)::bigint-prev,'distribuicoes',res);
 elsif t='sobra' then
 if not app_privado.rotina_campos(j,array['produto_id','nome','lote','lote_id','estado','quantidade_mil','unidade','medicao','destino','condicao','conservacao','data_preparo','validade','responsavel','liberado','motivo','custo_centavos']) then raise exception 'Campos sobra inválidos' using errcode='22023';end if;
 if ok then
 perform app_privado.rotina_texto(j,'nome',200,true);
 if coalesce(j->>'estado','') not in ('cru','preparado','devolvido') or coalesce(j->>'medicao','') not in ('medido','estimado','ausente') or coalesce(j->>'destino','') not in ('pendente','elegivel','devolucao','perda','descarte') then raise exception 'Classificação inválida' using errcode='22023';end if;
 if j->>'medicao'='ausente' then if j->'quantidade_mil' is distinct from 'null'::jsonb then raise exception 'Quantidade ausente não é zero' using errcode='22023';end if;q:=null;else q:=app_privado.rotina_num(j,'quantidade_mil',0,10000000000);perform app_privado.rotina_base(q,j->>'unidade',1);end if;
 if nullif(j->>'produto_id','') is not null and not exists(select 1 from jsonb_array_elements(cat->'produtos') a where a->>'id'=j->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;
 if nullif(j->>'lote_id','') is not null and not exists(select 1 from public.rotina_registros rr where rr.empresa_id=e and rr.id=(j->>'lote_id')::uuid and rr.tipo='producao' and rr.status='confirmado' and app_privado.acesso_rotina(e,rr.ponto_id,rr.tipo,false) and (rr.ponto_id=p or exists(select 1 from jsonb_array_elements(rr.dados->'distribuicoes') a where a->>'ponto_id'=p))) then raise exception 'Lote inválido' using errcode='22023';end if;
 if j->>'destino'='elegivel' then
 if not exists(select 1 from public.vinculos where empresa_id=e and usuario_id=auth.uid() and papel in ('dono','administrador')) or (j->'liberado') is distinct from 'true'::jsonb or q is null or q=0 or j->>'estado'='devolvido' or nullif(j->>'validade','') is null or (j->>'validade')::date<d or nullif(j->>'data_preparo','') is null or (j->>'data_preparo')::date>d or (j->>'validade')::date<(j->>'data_preparo')::date then raise exception 'Sobra não liberada' using errcode='22023';end if;
 perform app_privado.rotina_texto(j,'lote',120,true);perform app_privado.rotina_texto(j,'condicao',500,true);perform app_privado.rotina_texto(j,'conservacao',500,true);perform app_privado.rotina_texto(j,'responsavel',160,true);
 elsif j->>'destino' in ('perda','descarte','devolucao') then perform app_privado.rotina_texto(j,'motivo',500,true);end if;
 if j->'custo_centavos' is not null and j->'custo_centavos'<>'null'::jsonb then cx:=app_privado.rotina_num(j,'custo_centavos',0,10000000000);end if;
 return jsonb_build_object('quantidade_mil',q,'elegivel',j->>'destino'='elegivel','perda_custo',case when j->>'destino' in ('perda','descarte') then cx else null end,'liberado_por',case when j->>'destino'='elegivel' then auth.uid() else null end);
 end if;
 elsif t='planejamento' then
 if not app_privado.rotina_campos(j,array['produto_id','nome','demanda_mil','unidade','rendimento','pedidos_mil','observacao']) then raise exception 'Planejamento inválido' using errcode='22023';end if;
 if ok then if not exists(select 1 from jsonb_array_elements(cat->'produtos') z where z->>'id'=j->>'produto_id') then raise exception 'Produto inválido' using errcode='22023';end if;perform app_privado.rotina_base(app_privado.rotina_num(j,'demanda_mil',0,10000000000),j->>'unidade',1);perform app_privado.rotina_num(j,'rendimento',1,100000);if j->'pedidos_mil' is not null and j->'pedidos_mil'<>'null'::jsonb then perform app_privado.rotina_num(j,'pedidos_mil',0,10000000000);end if;end if;
 end if;return '{}'::jsonb;
end$$;
revoke all on function app_privado.rotina_resumo(uuid,text,date,text,jsonb,jsonb,boolean,uuid) from public,anon,authenticated;
-- Ligação financeira única. O fechamento continua a única fonte de movimento financeiro.
create function app_privado.rotina_ligar_compra(e uuid,p text,d date,registro uuid,j jsonb,h text,desp uuid,integrar boolean) returns uuid
language plpgsql set search_path='' as $$
declare f public.fechamentos%rowtype; ds public.fechamento_despesas%rowtype; payload jsonb; x jsonb;lista jsonb;documentos jsonb; sid uuid;vid uuid;
begin
 if desp is not null then
 select * into ds from public.fechamento_despesas where id=desp and empresa_id=e and ponto_id=p;
 if ds.id is null or not exists(select 1 from public.fechamentos fc where fc.id=ds.fechamento_id and fc.data=d) or ds.valor<>(j->>'total')::bigint or ds.pago<>(j->>'pago')::bigint or ds.fornecedor_id is distinct from nullif(j->>'fornecedor_id','') or ds.natureza<>'insumo' or (h is not null and ds.doc_hash is distinct from h) then raise exception 'Despesa vinculada difere da nota; confira fechamento' using errcode='22023';end if;
 return desp;
 end if;
 -- Se já existe comprovante no fechamento, exigir vínculo, não relançar.
 if h is not null and exists(select 1 from public.fechamento_documentos x where x.empresa_id=e and x.hash=h) then raise exception 'Comprovante existente; vincule a despesa correspondente' using errcode='22023';end if;
 if not integrar then return null;end if;
 select * into f from public.fechamentos where empresa_id=e and ponto_id=p and data=d for update;
 if f.status='concluido' then raise exception 'Reabra o fechamento antes de vincular uma nova compra' using errcode='42501';end if;
 sid:=f.id;vid:=registro;
 -- ID da compra = ID da nova despesa, prevenindo repetição; todas as alterações na mesma transação.
 x:=jsonb_build_object('id',vid,'fornecedor_id',j->>'fornecedor_id','categoria','Compras','descricao',left('Nota '||(j->>'numero'),200),'natureza','insumo','valor',(j->>'total')::bigint,'pago',(j->>'pago')::bigint,'meio',nullif(j->>'meio',''),'conta_id',nullif(j->>'conta_id',''),'data_pagamento',nullif(j->>'data_pagamento',''),'vencimento',nullif(j->>'vencimento',''),'doc_hash',h,'doc_linha',case when h is not null then 'nota' else null end,'referencia',j->>'numero');
 select coalesce(jsonb_agg(to_jsonb(z)),'[]') into lista from public.fechamento_despesas z where z.fechamento_id=sid;
 select coalesce(jsonb_agg(to_jsonb(z)),'[]') into documentos from public.fechamento_documentos z where z.fechamento_id=sid;
 if h is not null then documentos:=documentos||jsonb_build_array(jsonb_build_object('hash',h,'tipo',coalesce(nullif(j->>'tipo_doc',''),'imagem'),'referencia',j->>'numero'));end if;
 payload:=coalesce(to_jsonb(f),'{}')||jsonb_build_object('despesas',lista||jsonb_build_array(x),'vendas',(select coalesce(jsonb_agg(to_jsonb(z)),'[]') from public.fechamento_vendas z where z.fechamento_id=sid),'produtos',(select coalesce(jsonb_agg(to_jsonb(z)),'[]') from public.fechamento_produtos z where z.fechamento_id=sid),'documentos',documentos,'despesas_confirmadas',false,'vendas_confirmadas',coalesce(f.vendas_confirmadas,false),'suprimentos',coalesce(f.suprimentos,0),'retiradas',coalesce(f.retiradas,0));
 perform app_privado.salvar_fechamento(e,p,d,coalesce(f.revisao,0),payload,'salvar','Compra vinculada');
 return vid;
end$$;
revoke all on function app_privado.rotina_ligar_compra(uuid,text,date,uuid,jsonb,text,uuid,boolean) from public,anon,authenticated;
-- O fechamento substitui linhas em transação. A FK deferida e a constraint abaixo
-- impedem que uma nota continue vinculada a valor/fornecedor alterado silenciosamente.
create function app_privado.rotina_conferir_despesa() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.rotina_registros r where r.despesa_id=new.id and (r.empresa_id<>new.empresa_id or r.ponto_id<>new.ponto_id or r.tipo<>'compra' or (r.dados->>'total')::bigint<>new.valor or (r.dados->>'pago')::bigint<>new.pago or r.dados->>'fornecedor_id' is distinct from new.fornecedor_id or (r.hash_doc is not null and r.hash_doc is distinct from new.doc_hash))) then raise exception 'Compra vinculada: revise também a nota' using errcode='22023';end if;return null;
end$$;
revoke all on function app_privado.rotina_conferir_despesa() from public,anon,authenticated;
create constraint trigger rotina_despesa_coerente after insert or update on public.fechamento_despesas deferrable initially deferred for each row execute function app_privado.rotina_conferir_despesa();

create function app_privado.salvar_rotina(e uuid,i uuid,p text,d date,t text,r bigint,j jsonb,s text,m text,h text,desp uuid,integrar boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.rotina_registros%rowtype;ret public.rotina_registros%rowtype;cat jsonb;calc jsonb;chave text;link uuid;isadmin boolean;
begin
 if not app_privado.acesso_rotina(e,p,t,true) then raise exception 'Acesso negado' using errcode='42501';end if;
 if i is null or d is null or r is null or r<0 or t not in ('cardapio','compra','producao','sobra','preco','planejamento') or s not in ('rascunho','confirmado','cancelado') or jsonb_typeof(j) is distinct from 'object' or octet_length(j::text)>150000 or length(coalesce(m,''))>1000 or (t<>'compra' and (h is not null or desp is not null or integrar)) then raise exception 'Dados inválidos' using errcode='22023';end if;
 select dados into cat from public.cadastros_empresa where empresa_id=e for share;
 if p<>'*' and not exists(select 1 from jsonb_array_elements(cat->'pontos') z where z->>'id'=p and coalesce(z->>'status','')<>'inativo') then raise exception 'Ponto inválido' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(e::text,91));
 select * into old from public.rotina_registros where empresa_id=e and id=i for update;
 isadmin:=exists(select 1 from public.vinculos where empresa_id=e and usuario_id=auth.uid() and papel in ('dono','administrador'));
 if old.id is not null then
 if old.ponto_id<>p or old.data<>d or old.tipo<>t or not app_privado.acesso_rotina(e,old.ponto_id,old.tipo,true) then raise exception 'Identidade imutável' using errcode='42501';end if;
 if old.revisao=r+1 and old.dados=j and old.status=s and old.hash_doc is not distinct from h and (old.despesa_id is not distinct from desp or integrar and old.despesa_id=i) then return to_jsonb(old);end if;
 if old.revisao<>r then raise exception 'Revisão divergente' using errcode='40001';end if;
 if old.status='cancelado' or old.status='confirmado' and (not isadmin or length(trim(coalesce(m,'')))<3) then raise exception 'Correção exige autorização e motivo' using errcode='42501';end if;
 if old.despesa_id is not null and (s<>'confirmado' or desp is distinct from old.despesa_id) then raise exception 'Nota vinculada precisa permanecer conciliada' using errcode='22023';end if;
 insert into app_privado.revisoes_rotina(empresa_id,id,revisao,anterior,motivo,usuario_id) values(e,i,r,to_jsonb(old),coalesce(nullif(m,''),'Revisão de rascunho'),auth.uid());
 else if r<>0 or s='cancelado' then raise exception 'Revisão inválida' using errcode='40001';end if;end if;
 if s='cancelado' and (not isadmin or length(trim(coalesce(m,'')))<3) then raise exception 'Cancelamento não autorizado' using errcode='42501';end if;
 if s='cancelado' then j:=old.dados;calc:=old.resumo;h:=old.hash_doc;chave:=old.chave_nota;else
 calc:=app_privado.rotina_resumo(e,p,d,t,j,cat,s='confirmado',i);
 if t='compra' then
 if h is not null and h !~ '^[0-9a-f]{64}$' then raise exception 'Hash inválido' using errcode='22023';end if;
 if nullif(trim(j->>'numero'),'') is not null and nullif(j->>'fornecedor_id','') is not null then chave:=(j->>'fornecedor_id')||':'||app_privado.normalizar_fin(j->>'numero');end if;
 if s='confirmado' then link:=app_privado.rotina_ligar_compra(e,p,d,i,j,h,desp,integrar);elsif desp is not null or integrar then raise exception 'Confirme a nota antes de integrar' using errcode='22023';end if;
 end if;end if;
 insert into public.rotina_registros(empresa_id,id,ponto_id,data,tipo,status,revisao,dados,resumo,hash_doc,chave_nota,despesa_id,atualizado_por)
 values(e,i,p,d,t,s,r+1,j,calc,h,chave,link,auth.uid()) on conflict(empresa_id,id) do update set status=excluded.status,revisao=excluded.revisao,dados=excluded.dados,resumo=excluded.resumo,hash_doc=excluded.hash_doc,chave_nota=excluded.chave_nota,despesa_id=excluded.despesa_id,atualizado_em=now(),atualizado_por=auth.uid() returning * into ret;
 return to_jsonb(ret);
end$$;
revoke all on function app_privado.salvar_rotina(uuid,uuid,text,date,text,bigint,jsonb,text,text,text,uuid,boolean) from public,anon;
grant execute on function app_privado.salvar_rotina(uuid,uuid,text,date,text,bigint,jsonb,text,text,text,uuid,boolean) to authenticated;
create function public.salvar_rotina(p_empresa uuid,p_id uuid,p_ponto text,p_data date,p_tipo text,p_revisao bigint,p_dados jsonb,p_status text,p_motivo text,p_hash text,p_despesa uuid,p_integrar boolean) returns jsonb
language sql security invoker set search_path='' as $$select app_privado.salvar_rotina(p_empresa,p_id,p_ponto,p_data,p_tipo,p_revisao,p_dados,p_status,p_motivo,p_hash,p_despesa,p_integrar)$$;
revoke all on function public.salvar_rotina(uuid,uuid,text,date,text,bigint,jsonb,text,text,text,uuid,boolean) from public,anon;
grant execute on function public.salvar_rotina(uuid,uuid,text,date,text,bigint,jsonb,text,text,text,uuid,boolean) to authenticated;
