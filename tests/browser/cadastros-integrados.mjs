import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})});
try{
 const c=await browser.newContext({viewport:{width:360,height:800},serviceWorkers:'block'});
 await c.addInitScript(()=>sessionStorage.setItem('gestao-restaurante:sessao',JSON.stringify({user_id:'ficticio',email:'exemplo@example.invalid',access_token:'mock-sem-validade',refresh_token:'sem-validade',expires_at:Date.now()+3600000})));
 const a={versao:2,empresa:{nomeFantasia:{valor:'Empresa fictícia A'},capacidade:{valor:'Texto histórico de capacidade'},modeloComercial:{valor:'Texto histórico de comercialização'}},pontos:[{id:'p1',nome:'Centro'},{id:'p2',nome:'Jardim'},{id:'p3',nome:'Praça'}],produtos:[],operadoras:[],beneficios:[],equipamentos:[],fornecedores:[],contas:[],condicoes:[],setores:[],preparacao:[]};
 const b=structuredClone(a);b.empresa={nomeFantasia:{valor:'Empresa fictícia B'}};
 const database={a:{dados:a,revisao:0},b:{dados:b,revisao:0}};let saves=0;
 await c.route('**/*',async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  if(u.origin==='http://127.0.0.1:8080')return route.continue();
  const headers={'access-control-allow-origin':'http://127.0.0.1:8080','access-control-allow-methods':'GET,PATCH,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer','content-type':'application/json'};
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  let payload,status=200;
  if(u.pathname==='/auth/v1/user')payload={id:'ficticio',email_confirmed_at:'2026-12-28T12:00:00Z',is_anonymous:false};
  else if(u.pathname==='/rest/v1/empresas')payload=[{id:'a',nome:'Empresa fictícia A'},{id:'b',nome:'Empresa fictícia B'}];
  else if(u.pathname==='/rest/v1/cadastros_empresa'){
   const k=u.searchParams.get('empresa_id')?.replace(/^eq\./,'');if(!database[k]){status=400;payload={message:'Dados fictícios inválidos'};}
   else if(method==='PATCH'){const body=route.request().postDataJSON();if(u.searchParams.get('revisao')!=='eq.'+database[k].revisao){payload=[];}else{database[k]=structuredClone(body);saves++;payload=[database[k]];}}
   else payload=[database[k]];
  }else{return route.abort();}
  return route.fulfill({status,headers,body:JSON.stringify(payload)});
 });
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8080/');await page.locator('#empresaSelect').waitFor();
 const aba=async slug=>{await page.evaluate(x=>location.hash='#/cadastro/'+x,slug);await page.locator('.groupnav a.active[href="#/cadastro/'+slug+'"]').waitFor();await page.locator('#recordform').waitFor();};
 const salvar=async()=>{const before=saves;await Promise.all([page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/rest/v1/cadastros_empresa')),page.locator('#recordform button[type=submit], #recordform button:not([type])').first().click()]);await page.locator('#recordform button:not([type]):enabled').first().waitFor();await page.waitForFunction(()=>document.querySelector('#aviso')?.textContent.includes('Alterações salvas'));assert.equal(saves,before+1);};
 await aba('operadoras');await page.locator('#recordform [name=nome]').fill('Operadora Exemplo');assert.equal(await page.locator('[name=codigo]').inputValue(),'OP-001');assert.equal(await page.locator('[name=codigo]').getAttribute('readonly'),'');await salvar();
 const op=database.a.dados.operadoras[0];assert.equal(op.codigo,'OP-001');
 await aba('beneficios');await page.locator('#recordform [name=nome]').fill('Vale Exemplo');await salvar();const vale=database.a.dados.beneficios[0];
 await aba('equipamentos');assert.equal(await page.locator('[name=codigo]').inputValue(),'MQ-001');
 assert.equal(await page.locator('[name=operadora]').inputValue(),op.id);await page.locator('[name=ponto]').selectOption('p2');await page.locator('[name=modalidades]').fill('Crédito, Débito');await page.locator('[name=beneficios]').check();await salvar();
 let eq=database.a.dados.equipamentos[0];assert.equal(eq.operadoraId,op.id);assert.equal(eq.pontoId,'p2');assert.deepEqual(eq.beneficioIds,[vale.id]);assert.equal(eq.codigo,'MQ-001');
 await aba('condicoes');assert.equal(await page.locator('[name=equipamento]').inputValue(),eq.id);assert.match(await page.locator('[data-resumo-maquina]').innerText(),/Operadora Exemplo.*Jardim/);
 assert.deepEqual(await page.locator('#modalidadesDoTerminal option').evaluateAll(o=>o.map(x=>x.value)),['Crédito','Débito','Vale Exemplo']);
 await page.locator('[name=modalidade]').fill('Crédito');await page.locator('[name=taxa]').fill('2,1');await salvar();
 assert.equal(database.a.dados.condicoes[0].equipamentoId,eq.id);assert.equal(database.a.dados.condicoes[0].taxa,2.1);
 await aba('operadoras');await page.getByRole('button',{name:'Editar',exact:true}).first().click();await page.locator('#recordform [name=nome]').fill('Operadora Atualizada');await salvar();
 assert.equal(database.a.dados.equipamentos[0].operadora,'Operadora Atualizada');assert.equal(database.a.dados.equipamentos[0].operadoraId,op.id);
 await aba('equipamentos');await page.getByRole('button',{name:'Editar',exact:true}).first().click();assert.equal(await page.locator('[name=operadora]').inputValue(),op.id);assert.equal(await page.locator('[name=ponto]').inputValue(),'p2');assert.equal(await page.locator('[name=beneficios]').isChecked(),true);
 for(const [w,h] of [[360,800],[768,1024],[1024,768],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'layout '+w);if(process.env.PREVIA_DIR)await page.screenshot({path:process.env.PREVIA_DIR+'/cadastros-'+w+'.png',fullPage:true});}
 await aba('condicoes');await page.getByRole('button',{name:'Editar',exact:true}).first().click();assert.match(await page.locator('[data-resumo-maquina]').innerText(),/Operadora Atualizada/);assert.equal(await page.locator('[name=taxa]').inputValue(),'2,1');
 await page.reload();await page.locator('#empresaSelect').waitFor();await aba('equipamentos');assert.equal(await page.locator('[name=operadora] option').count(),3);
 await page.locator('#empresaSelect').selectOption('b');await page.waitForFunction(()=>document.querySelector('#empresaSelect')?.value==='b'&&location.hash==='#/inicio');await aba('equipamentos');assert.equal(await page.locator('[name=operadora] option').count(),2);assert.equal(database.b.revisao,0);assert.deepEqual(errors,[]);

 // Sem catálogo na empresa B: inclusão na própria tela; sem alterar empresa A.
 const revA=database.a.revisao;
 assert.equal(await page.locator('[name=operadora]').inputValue(),'__novo_cadastro__');
 await page.locator('[name=operadora_nome]').fill('Operadora Manual');
 await page.locator('[name=operadora_codigoProprio]').fill('CONTR-42');
 await page.locator('[name=ponto]').selectOption('__novo_cadastro__');
 await page.locator('[name=ponto_nome]').fill('Novo ponto');
 await page.locator('[name=ponto_codigoProprio]').fill('UN-42');
 await page.locator('[name=codigoTerminal]').fill('SER-003');
 await page.locator('[name=modalidades]').fill('Crédito, Pix');
 await page.locator('[name=beneficios_novos]').fill('ValeCard, ValeCard, Vale Shopping');
 for(const [w,h] of [[360,800],[768,1024],[1024,768],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'formulário manual '+w);}
 await salvar();
 const d=database.b.dados,opB=d.operadoras[0],pB=d.pontos.at(-1),eqB=d.equipamentos[0];
 assert.equal(d.operadoras.length,1);assert.equal(opB.codigoProprio,'CONTR-42');assert.equal(d.pontos.length,4);assert.equal(pB.codigoProprio,'UN-42');assert.equal(eqB.operadoraId,opB.id);assert.equal(eqB.pontoId,pB.id);assert.equal(eqB.codigoTerminal,'SER-003');assert.equal(d.beneficios.length,2);
 await aba('condicoes');assert.equal(await page.locator('[name=equipamento]').inputValue(),eqB.id);
 await page.locator('[name=equipamento]').selectOption('__novo_cadastro__');
 assert.equal(await page.locator('[name=equipamento_operadora]').inputValue(),opB.id);
 await page.locator('[name=equipamento_ponto]').selectOption('p2');
 await page.locator('[name=modalidade]').fill('Débito');await page.locator('[name=taxa]').fill('1,2');
 const savesAntes=saves;
 await page.locator('#recordform button:not([type])').first().click();
 await page.getByText('Informe o nome ou o identificador da nova maquininha.',{exact:true}).waitFor();assert.equal(saves,savesAntes);
 await page.locator('[name=equipamento_nome]').fill('Outra maquininha');
 await page.locator('[name=equipamento_codigoTerminal]').fill('SER-004');
 await page.locator('[name=equipamento_modalidades]').fill('Débito');
 await salvar();
 assert.equal(database.b.dados.equipamentos.length,2);assert.equal(database.b.dados.condicoes[0].equipamentoId,database.b.dados.equipamentos[1].id);assert.equal(database.b.dados.operadoras.length,1);assert.equal(database.a.revisao,revA);assert.deepEqual(errors,[]);
 console.log('CADASTRO_SEMIAUTOMATICO_MANUAL_FALTANTE_CODIGO_PROPRIO_E_SALVAMENTO_UNICO_OK');
 console.log('CADASTROS_INTEGRADOS_UI_4_TAMANHOS_VINCULOS_RENOMEACAO_E_ISOLAMENTO_MOCK_OK');await c.close();
}finally{await browser.close()}
