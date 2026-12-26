import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
for(const [width,height] of [[360,800],[768,1024],[1024,768],[1440,900]]){
const p=await browser.newPage({viewport:{width,height}}), errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:8080/preview/rotina-hosted.html');
await p.getByRole('heading',{name:'Vendas registradas por ponto'}).waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
await p.locator('[data-rot="tab:compra"]').first().click();await p.getByText('Nota FICT-1201',{exact:true}).waitFor();
await p.getByRole('button',{name:'Novo registro'}).click();await p.locator('[data-rot-file]').last().setInputFiles({name:'nota.txt',mimeType:'text/plain',buffer:Buffer.from('Fornecedor: Mercado Exemplo\nNota: FICT-123\nData: 18/12/2026\nRefrigerante|1|fardo|42,00|42,00|0,00|12\nTotal: 42,00\nPago: 42,00')});
await p.getByText('Sugestões prontas para revisão.').waitFor();assert.equal(await p.locator('input[name=total]').inputValue(),'42');assert.equal(await p.locator('input[name=numero]').inputValue(),'FICT-123');
await p.locator('button[value=rascunho]').click();await p.getByText('Nota FICT-123',{exact:true}).waitFor();assert.deepEqual(errors,[]);await p.close();
}
console.log('ROTINA_BROWSER_4_TAMANHOS_OK');
}finally{await browser.close()}
