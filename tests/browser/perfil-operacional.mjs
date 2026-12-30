import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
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
 await page.goto('http://127.0.0.1:8080/');await page.locator('#empresaSelect').waitFor();await page.evaluate(()=>location.hash='#/cadastro/empresa');
 await page.getByRole('heading',{name:'Produção e comercialização'}).waitFor();
 assert.equal(await page.locator('[name=op_capacidadeRefeicoesDia]').inputValue(),'');
 for(const [w,h] of [[360,800],[768,1024],[1024,768],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'layout '+w);}
 await page.locator('[name=op_capacidadeRefeicoesDia]').fill('300');await page.locator('[name=op_refrigerantesDia]').fill('50');
 await page.locator('[name=op_produtos][value=marmitas]').check();await page.locator('[name=op_canais][value=loja]').check();
 await page.getByText('Detalhar capacidade por tipo de refeição (opcional)',{exact:true}).click();await page.locator('[name=op_capacidadeMarmitasDia]').fill('301');
 await page.getByRole('button',{name:'Salvar dados',exact:true}).click();await page.getByText('A soma das categorias de refeições não pode ultrapassar a capacidade total.',{exact:true}).waitFor();assert.equal(saves,0);
 await page.locator('[name=op_capacidadeMarmitasDia]').fill('200');await page.locator('[name=op_capacidadePratosDia]').fill('100');
 await page.getByText('Detalhar refrigerantes por tamanho (opcional)',{exact:true}).click();await page.locator('[name=op_refri_lata350]').fill('30');await page.locator('[name=op_refri_garrafa600]').fill('20');
 await page.getByText('Distribuição planejada por ponto de venda · 3 ponto(s) cadastrado(s)',{exact:true}).click();await page.locator('[name=op_ponto_ref_p1]').fill('100');await page.locator('[name=op_ponto_ref_p2]').fill('120');await page.locator('[name=op_ponto_ref_p3]').fill('80');
 await page.getByRole('button',{name:'Salvar dados',exact:true}).click();await page.getByText('Alterações salvas na nuvem.',{exact:true}).waitFor();
 assert.equal(saves,1);assert.equal(database.a.dados.empresa.capacidade.valor,'Texto histórico de capacidade');assert.equal(database.a.dados.empresa.modeloComercial.valor,'Texto histórico de comercialização');
 assert.equal(database.a.dados.empresa.perfilOperacional.valor.capacidadeRefeicoesDia,300);assert.equal(database.a.dados.empresa.perfilOperacional.valor.refrigerantesDia,50);assert.equal(database.a.dados.empresa.perfilOperacional.valor.pontos.length,3);assert.equal(database.b.revisao,0);
 await page.reload();await page.locator('#empresaSelect').waitFor();await page.evaluate(()=>location.hash='#/cadastro/empresa');await page.getByRole('heading',{name:'Produção e comercialização'}).waitFor();assert.equal(await page.locator('[name=op_capacidadeRefeicoesDia]').inputValue(),'300');
 await page.locator('#empresaSelect').selectOption('b');await page.waitForFunction(()=>document.querySelector('#empresaSelect')?.value==='b'&&location.hash==='#/inicio');await page.evaluate(()=>location.hash='#/cadastro/empresa');await page.getByRole('heading',{name:'Produção e comercialização'}).waitFor();assert.equal(await page.locator('[name=op_capacidadeRefeicoesDia]').inputValue(),'');assert.deepEqual(errors,[]);
 console.log('PERFIL_OPERACIONAL_UI_4_TAMANHOS_SALVAMENTO_E_ISOLAMENTO_MOCK_OK');await c.close();
}finally{await browser.close()}
