import {catalogo,fechamentos} from '../fixtures/fechamento-demo.mjs';
const company='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
const users={dono:'20000000-0000-4000-8000-000000000001',op:'20000000-0000-4000-8000-000000000002',leitor:'20000000-0000-4000-8000-000000000003',outro:'20000000-0000-4000-8000-000000000004',sem:'20000000-0000-4000-8000-000000000005',naoconfirmado:'20000000-0000-4000-8000-000000000006',vencido:'20000000-0000-4000-8000-000000000007'};
const sessions=Object.fromEntries(Object.keys(users).map((k,i)=>[k,'30000000-0000-4000-8000-'+String(i+1).padStart(12,'0')]));
const str=s=>"'"+String(s).replaceAll("'","''")+"'";
const js=o=>str(JSON.stringify(o))+'::jsonb';
const auth=k=>"set local role authenticated; select set_config('request.jwt.claims',"+str(JSON.stringify({sub:users[k],session_id:sessions[k],role:'authenticated',aal:'aal1'}))+",true);";
const assert=(expr,msg)=>"do $$ begin if not coalesce(("+expr+"),false) then raise exception "+str(msg)+"; end if; end $$;";
const denied=(query,code='42501')=>"do $$ begin begin "+query+"; raise exception 'Falhou: operação deveria ser negada'; exception when sqlstate "+str(code)+" then null; end; end $$;";
const payload=f=>{let x=structuredClone(f);delete x.id;delete x.resumo;x.revisao=0;return js(x)};
console.log('begin;');
for(const [k,u] of Object.entries(users)){console.log(`insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('${u}','${k}@example.invalid',${k==='naoconfirmado'?'null':'now()'},false);`);console.log(`insert into auth.sessions(id,user_id,created_at,updated_at,aal,not_after) values('${sessions[k]}','${u}',now(),now(),'aal1',${k==='vencido'?"now()-interval '1 day'":'null'});`)}
console.log(`insert into public.empresas(id,nome) values('${company}','Essência fictícia'),('${other}','Segunda fictícia');`);
console.log(`insert into public.cadastros_empresa(empresa_id,dados) values('${company}',${js(catalogo)}),('${other}',${js(catalogo)});`);
for(const [k,role,emp] of [['dono','dono',company],['op','operador',company],['leitor','leitor',company],['outro','dono',other],['naoconfirmado','dono',company],['vencido','dono',company]])console.log(`insert into public.vinculos(empresa_id,usuario_id,papel) values('${emp}','${users[k]}','${role}');`);
console.log(auth('dono'));
for(const f of fechamentos){
 console.log(`select public.salvar_fechamento('${company}','${f.ponto_id}','${f.data}',0,${payload(f)},'concluir','');`);
 for(const k of ['bruto','taxas','liquido','recebido','aReceber','despesas','pagas','pendentes','custos','resultadoParcial','esperado','diferenca'])console.log(assert(`(select (resumo->>'${k}')::bigint from public.fechamentos where empresa_id='${company}' and ponto_id='${f.ponto_id}')=${f.resumo[k]}`,f.ponto_id+' '+k));
}
console.log(assert("(select count(*) from public.fechamentos)=3","dono vê três pontos"));
console.log(`select public.permitir_ponto_fechamento('${company}','${users.op}','p0',true); select public.permitir_ponto_fechamento('${company}','${users.leitor}','p1',true);`);
console.log(denied(`perform public.salvar_fechamento('${other}','p0','2026-12-18',0,${payload(fechamentos[0])},'concluir','')`));
console.log(denied(`update public.fechamentos set status='rascunho' where empresa_id='${company}'`));
console.log(denied(`perform public.salvar_fechamento('${company}','p0','2026-12-18',1,${payload(fechamentos[0])},'salvar','')`));
console.log(denied(`perform public.salvar_fechamento('${company}','p0','2026-12-18',0,${payload(fechamentos[0])},'reabrir','testar')`,'40001'));
console.log(auth('op'),assert("(select count(*) from public.fechamentos)=1","operador vê só ponto autorizado"),assert("(select count(*) from public.fechamento_vendas)=6","operador não vê vendas dos outros pontos"));
console.log(assert(`jsonb_array_length(public.catalogo_operacional('${company}')->'pontos')=1`,"catálogo operacional mínimo"));
console.log(denied(`perform public.salvar_fechamento('${company}','p1','2026-12-18',1,${payload(fechamentos[1])},'salvar','')`));
console.log(denied(`perform public.salvar_fechamento('${company}','p0','2026-12-18',1,${payload(fechamentos[0])},'reabrir','testar')`));
console.log(auth('leitor'),assert("(select count(*) from public.fechamentos)=1","leitor vê apenas ponto autorizado"),denied(`perform public.salvar_fechamento('${company}','p1','2026-12-18',1,${payload(fechamentos[1])},'salvar','')`));
for(const k of ['outro','sem','naoconfirmado','vencido'])console.log(auth(k),assert("(select count(*) from public.fechamentos)=0",k+' sem acesso'),assert("(select count(*) from public.fechamento_vendas)=0",k+' detalhes ocultos'));
console.log(auth('dono'),`select public.salvar_fechamento('${company}','p0','2026-12-18',1,'{}'::jsonb,'reabrir','Conferência fictícia');`.replace("'{}'::jsonb","'{}'::jsonb"),assert("(select status from public.fechamentos where ponto_id='p0')='rascunho'","reabertura autorizada"));
// Save a multi-point document using distinct lines, then reject replay of the same line.
const hash='a'.repeat(64), p0=structuredClone(fechamentos[0]), p1=structuredClone(fechamentos[1]);
p0.documentos=[{hash,tipo:'csv'}];p0.vendas[0].doc_hash=hash;p0.vendas[0].doc_linha='t1';
p1.documentos=[{hash,tipo:'csv'}];p1.vendas[0].doc_hash=hash;p1.vendas[0].doc_linha='t1';
console.log(`select public.salvar_fechamento('${company}','p0','2026-12-18',2,${js(p0)},'concluir','');`);
console.log(`select public.salvar_fechamento('${company}','p1','2026-12-18',1,'{}','reabrir','Revisar comprovante');`);
console.log(denied(`perform public.salvar_fechamento('${company}','p1','2026-12-18',2,${js(p1)},'concluir','')`,'22023'));
p1.vendas[0].doc_linha='t7';
console.log(`select public.salvar_fechamento('${company}','p1','2026-12-18',2,${js(p1)},'concluir','');`);
console.log(assert("(select count(*) from public.fechamento_documentos)=2","mesmo documento multiponto com linhas diferentes permitido"));
console.log(assert("(select count(*) from public.fechamento_vendas)=15","replay rejeitado, nenhuma venda duplicada"));
console.log('reset role;');console.log(assert("(select count(*) from app_privado.revisoes_fechamento)>=1","auditoria da reabertura"));
console.log(`delete from auth.sessions where id='${sessions.op}';`,auth('op'),assert("(select count(*) from public.fechamentos)=0","sessão revogada bloqueada"));
console.log('set local role anon;',denied('perform count(*) from public.fechamentos'), 'reset role; rollback;');
console.log("\\echo HOMOLOGACAO_SQL_FICTICIA_OK");
