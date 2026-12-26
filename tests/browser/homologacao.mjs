import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
try {
 const sizes=[[360,800],[768,1024],[1024,768],[1440,900]];
 await mkdir('test-results',{recursive:true});
 for(const [width,height] of sizes){
   const page=await browser.newPage({viewport:{width,height}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8080/preview/hosted.html');
   await page.getByText('Consolidado dos pontos',{exact:true}).waitFor();
   assert.equal(await page.getByText('R$ 1.780,00',{exact:true}).count(),1);
   for(const n of ['Unidade Centro','Unidade Jardim','Unidade Praça'])await page.getByRole('heading',{name:n,exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'overflow em '+width);
   await page.screenshot({path:'test-results/painel-'+width+'.png',fullPage:true});
   await page.locator('[data-home-open="p0"]').click();
   await page.getByRole('heading',{name:'Fechamento diário',exact:true}).waitFor();
   await page.getByText('R$ 700,00',{exact:true}).first().waitFor();
   await page.screenshot({path:'test-results/fechamento-'+width+'.png',fullPage:true});
   assert.deepEqual(errors,[]);
   await page.close();console.log('Layout e navegação reais:',width,height);
 }
 const page=await browser.newPage({viewport:{width:768,height:1024}});await page.goto('http://127.0.0.1:8080/preview/hosted.html');
 page.on('pageerror',e=>console.error('Erro navegador (fixture fictícia):',e.message));page.on('requestfailed',r=>console.error('Requisição local falhou:',r.url(),r.failure()?.errorText));page.on('response',r=>{if(r.status()>=400)console.error('HTTP local:',r.status(),r.url())});
 const files=['CENTRO-01.png','CENTRO-01.pdf','CENTRO-01-digitalizado.pdf','Tres-pontos.docx','Tres-pontos.xlsx','Tres-pontos.csv','CENTRO-01.txt'];
 const failures=[];
 for(const name of files){try{
  const parsed=await page.evaluate(async name=>{const {lerComprovante}=await import('/js/comprovantes.js');const resp=await fetch('/tests/fixtures/comprovantes/'+name);const blob=await resp.blob();return await lerComprovante(new File([blob],name,{type:blob.type}));},name);
  const expected=name.startsWith('Tres-')?15:4;
  assert.equal(parsed.candidatos.length,expected,name+' '+JSON.stringify({confidence:parsed.confidence,candidatos:parsed.candidatos}));
  assert.equal(parsed.candidatos.reduce((s,x)=>s+(x.valor??0),0),name.startsWith('Tres-')?178000:49000,name);
  if(name==='CENTRO-01.png')assert.ok(parsed.confidence>0,'OCR real não executado');
  console.log('Leitura no Chromium:',name,expected);
 }catch(e){failures.push(name+': '+e.message);console.error('Falha de leitura:',name,e.message);}}
 const parse=async name=>page.evaluate(async name=>{const {lerComprovante}=await import('/js/comprovantes.js');const r=await fetch('/tests/fixtures/comprovantes/'+name);const b=await r.blob();return lerComprovante(new File([b],name,{type:b.type}))},name);
 const a=await parse('CENTRO-01.png'),b=await parse('CENTRO-01-copia.png');assert.equal(a.hash,b.hash);
 const bad=await parse('Campo-ilegivel.png');assert.ok(bad.candidatos.some(x=>x.valor===null));
 const div=await parse('Divergencia.pdf');assert.ok(div.candidatos.some(x=>x.totalDivergente===true),'total divergente precisa de revisão');
 await page.locator('[data-home-open="p0"]').click();
 await page.getByRole('heading',{name:'Fechamento diário',exact:true}).waitFor();
 await page.getByText('R$ 700,00',{exact:true}).first().waitFor();
 page.once('dialog',d=>d.accept('Revisão fictícia do comprovante'));
 await page.getByRole('button',{name:'Reabrir com justificativa'}).click();
 await page.getByRole('button',{name:'Salvar rascunho',exact:true}).waitFor();
 await page.locator('input[data-fin-files]').last().setInputFiles('tests/fixtures/comprovantes/Tres-pontos.csv');
 await page.getByRole('heading',{name:'Revisar leitura'}).waitFor();
 await page.getByText('Documento csv · 15 sugestão(ões) restante(s)',{exact:true}).waitFor();
 await page.locator('[name=fin-ponto]').selectOption('p1');
 await page.getByRole('button',{name:'Reabrir com justificativa'}).waitFor();
 page.once('dialog',d=>d.accept('Revisão fictícia do outro ponto'));
 await page.getByRole('button',{name:'Reabrir com justificativa'}).click();
 await page.getByRole('heading',{name:'Revisar leitura'}).waitFor();
 await page.getByText('Documento csv · 15 sugestão(ões) restante(s)',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Ir para Unidade Centro'}).click();
 await page.getByText('Ponto ativo: Unidade Centro · 18/12/2026',{exact:true}).waitFor();
 console.log('Arquivo multiponto preservado na troca de unidade; divergência identificada.');
 await page.close();
 assert.deepEqual(failures,[]);
}finally{await browser.close()}
