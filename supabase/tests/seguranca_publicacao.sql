begin;
-- Dados fictícios; rode apenas dentro de BEGIN/ROLLBACK.
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
('7cf10000-0000-4000-8000-000000000001','audit-owner-a@example.invalid',now(),false),
('7cf10000-0000-4000-8000-000000000002','audit-owner-b@example.invalid',now(),false),
('7cf10000-0000-4000-8000-000000000003','audit-reader@example.invalid',now(),false),
('7cf10000-0000-4000-8000-000000000004','audit-pending@example.invalid',null,false);
insert into auth.sessions(id,user_id,not_after)
select ('7cf20000-0000-4000-8000-00000000000'||i)::uuid, ('7cf10000-0000-4000-8000-00000000000'||i)::uuid, now()+interval '30 minutes' from generate_series(1,4) i;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7cf10000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"7cf20000-0000-4000-8000-000000000001"}',true);
select set_config('gr.test.a',public.criar_empresa('Auditoria fictícia A')::text,true);
do $$ declare n int; begin
select count(*) into n from public.cadastros_empresa where empresa_id=current_setting('gr.test.a')::uuid;
if n<>1 then raise exception 'owner cannot read'; end if;
update public.cadastros_empresa set dados=jsonb_set(dados,'{empresa}','{"teste":{"valor":"fictício","status":"confirmado"}}'),revisao=revisao+1 where empresa_id=current_setting('gr.test.a')::uuid;
get diagnostics n=row_count; if n<>1 then raise exception 'owner cannot write'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"7cf10000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1","session_id":"7cf20000-0000-4000-8000-000000000002"}',true);
select set_config('gr.test.b',public.criar_empresa('Auditoria fictícia B')::text,true);
do $$ declare n int; begin
select count(*) into n from public.cadastros_empresa where empresa_id=current_setting('gr.test.a')::uuid;
if n<>0 then raise exception 'cross-company read'; end if;
update public.cadastros_empresa set revisao=revisao+1 where empresa_id=current_setting('gr.test.a')::uuid;
get diagnostics n=row_count; if n<>0 then raise exception 'cross-company write'; end if;
if (select count(*) from public.vinculos where usuario_id='7cf10000-0000-4000-8000-000000000001')<>0 then raise exception 'cross-user links visible'; end if;
end $$;
reset role;
insert into public.vinculos(empresa_id,usuario_id,papel) values(current_setting('gr.test.a')::uuid,'7cf10000-0000-4000-8000-000000000003','leitor');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7cf10000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1","session_id":"7cf20000-0000-4000-8000-000000000003"}',true);
do $$ declare n int; begin
select count(*) into n from public.cadastros_empresa where empresa_id=current_setting('gr.test.a')::uuid;
if n<>1 then raise exception 'reader cannot read'; end if;
update public.cadastros_empresa set revisao=revisao+1 where empresa_id=current_setting('gr.test.a')::uuid;
get diagnostics n=row_count; if n<>0 then raise exception 'reader can write'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"7cf10000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1","session_id":"7cf20000-0000-4000-8000-000000000004"}',true);
do $$ begin
begin perform public.criar_empresa('E-mail sem confirmação'); raise exception 'unconfirmed user allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update auth.sessions set not_after=now()-interval '1 minute' where id='7cf20000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7cf10000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"7cf20000-0000-4000-8000-000000000001"}',true);
do $$ begin
if (select count(*) from public.cadastros_empresa where empresa_id=current_setting('gr.test.a')::uuid)<>0 then raise exception 'expired session reads'; end if;
begin perform public.criar_empresa('Sessão expirada'); raise exception 'expired user allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
if has_function_privilege('anon','public.criar_empresa(text)','EXECUTE') or has_function_privilege('anon','app_privado.criar_empresa_interna(text)','EXECUTE') then raise exception 'anonymous RPC exposed'; end if;
if has_table_privilege('authenticated','app_privado.revisoes_cadastro','SELECT') then raise exception 'audit exposed'; end if;
if (select count(*) from app_privado.revisoes_cadastro where empresa_id=current_setting('gr.test.a')::uuid)<>1 then raise exception 'audit missing'; end if;
if (select prosecdef from pg_proc where oid='public.criar_empresa(text)'::regprocedure) then raise exception 'public RPC still runs elevated'; end if;
end $$;
select 'PASS: acesso AAL1, proprietário, isolamento, leitor, e-mail, sessão expirada, anonimato e auditoria' as resultado;

rollback;
