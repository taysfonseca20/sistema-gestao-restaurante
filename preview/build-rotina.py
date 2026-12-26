from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
out=root.parent/'output';out.mkdir(exist_ok=True)
def wrap(path,name,uses,exports,transform=lambda s:s):
 s=(root/path).read_text()
 s=transform(re.sub(r'^import .*?;\s*$', '',s,flags=re.M).replace('export ',''))
 return 'const '+name+'=(()=>{'+uses+'\n'+s+'\nreturn {'+exports+'};})();\n'
finexports='novo,calcular,centavos,norm,dataHoje,ativos'
rot_exports='unidades,uuid,miles,compraResumo,producaoResumo,validar,alertas,sobraElegivel,precoEfetivo,diagnosticoVenda,sugerirCompra,custoParcial'
bound=wrap('js/money.js','moneyLib','','reaisParaCentavos')
bound+=wrap('js/fechamento.js','finLib','const {reaisParaCentavos}=moneyLib;',finexports)
bound+=wrap('js/rotina.js','rotLib','const {norm}=finLib;',rot_exports)
bound+=wrap('js/rotina-importar.js','impLib','const {centavos,norm}=finLib;const {miles,uuid,unidades}=rotLib;const lerDocumentoBruto=async()=>{throw Error("Nesta prévia offline, use a digitação manual. OCR e arquivos serão testados na versão hospedada.")};','extrairRotina,lerRotina')
bound+=wrap('tests/fixtures/fechamento-demo.mjs','finFixture','const {novo,calcular}=finLib;','catalogo,fechamentos,dataDemo,mockApi')
bound+=wrap('tests/fixtures/rotina-demo.mjs','rotFixture','const {catalogo,fechamentos,dataDemo,mockApi}=finFixture;const {compraResumo,producaoResumo,validar,sobraElegivel,uuid}=rotLib;','catalogoRotina,dataDemo,mockRotina',lambda s:s.replace('{dataDemo};',''))
bound+=wrap('js/rotina-ui.js','uiLib','const {'+rot_exports+'}=rotLib;const {centavos,norm,dataHoje,ativos}=finLib;const {lerRotina}=impLib;const remote=null;','criarRotinaUI')
script="""
const {catalogoRotina,dataDemo,mockRotina}=rotFixture;const app=document.querySelector('#app');
const notify=x=>{const el=document.querySelector('#aviso');el.textContent=x;el.hidden=false;clearTimeout(window.nt);window.nt=setTimeout(()=>el.hidden=true,5000)};
const ui=uiLib.criarRotinaUI({root:app,getContext:()=>({empresa:'ficticia',papel:'dono',dados:catalogoRotina,dataDemo}),notify,api:mockRotina()});
const nav=[['painel','Visão do dia','⌂'],['cardapio','Cardápio','▤'],['compra','Compras e notas','▧'],['producao','Produção','◷'],['sobra','Sobras','◉'],['preco','Preços e custos','R$'],['planejamento','Planejar amanhã','＋']];
function render(){const view=location.hash.split('/')[2]||'painel';document.querySelector('#nav').innerHTML=nav.map(([k,n,i])=>'<a class="nav-link '+(k===view?'active':'')+'" href="#/rotina/'+k+'"><span>'+i+'</span>'+n+'</a>').join('');ui.render('rotina/'+view);window.scrollTo(0,0)}
window.addEventListener('hashchange',()=>{if(location.hash==='#/fechamento'){notify('Esta prévia simula a seção Rotina. O fechamento real está preservado na Fase 2A.');location.hash='#/rotina/painel';return;}render()});
document.querySelector('#tema').addEventListener('change',e=>document.documentElement.dataset.tema=e.target.value);render();
"""
css=(root/'css/temas.css').read_text()+(root/'css/app.css').read_text()+"""
.demo-banner{padding:10px 16px;background:var(--tom);font-size:.8rem;text-align:center;border-bottom:1px solid var(--borda)}.demo-brand{font: bold 1.3rem Georgia,serif;padding:22px 10px;color:white}.nav-link span{width:25px;font-size:1.15rem;text-align:center}.demo-footer{color:#fff;padding:20px;font-size:.8rem}.demo-company{font-weight:bold}.topo select{max-width:140px}.demo-mobile{display:none}@media(max-width:760px){.demo-mobile{display:block;margin:0 0 12px}.topo select{max-width:115px}}
"""
header='''<!doctype html><html lang="pt-BR" data-tema="acolhedor"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Gestão Restaurante — Fase 2B funcional</title><style>'''
body='''</style></head><body><div id="shell"><aside id="lateral"><div class="demo-brand">Gestão<br>Restaurante</div><nav id="nav" class="nav-group"></nav><div class="lateral-bottom demo-footer">Demonstração isolada.</div></aside><section id="workspace"><header class="topo"><div class="company-switch demo-company">Essência &amp; Sabor</div><select id="tema" aria-label="Tema"><option value="acolhedor">Aconchego</option><option value="rose">Rosé</option><option value="botanico">Botânico</option><option value="lavanda">Lavanda</option><option value="minimalista">Minimalista</option><option value="executivo">Executivo</option><option value="dark">Dark</option></select></header><div class="demo-banner"><strong>Prévia funcional · dados fictícios.</strong> Nenhuma alteração toca no restaurante. Dados duram nesta sessão. OCR e upload completo exigem versão hospedada.</div><main id="app"></main></section></div><div id="aviso" role="status" hidden></div><script type="module">'''
(out/'Previa_Funcional_Fase_2B.html').write_text(header+css+body+bound+script+'</script></body></html>')
(out/'preview-rotina-check.mjs').write_text(bound+script)
hosted=header.replace("script-src 'unsafe-inline'","script-src 'self' 'wasm-unsafe-eval'").replace("connect-src 'none'","connect-src 'self'; worker-src 'self' blob:").replace("default-src 'none'","default-src 'self'")
hostbody=body.replace('OCR e upload completo exigem versão hospedada.','Leitura local de arquivos, sem dados reais.').replace('<script type="module">','<script type="module" src="rotina-hosted.mjs">')
(root/'preview/rotina-hosted.html').write_text(hosted+css+hostbody+'</script></body></html>')
(root/'preview/rotina-hosted.mjs').write_text("import {criarRotinaUI} from '../js/rotina-ui.js';\nimport {catalogoRotina,dataDemo,mockRotina} from '../tests/fixtures/rotina-demo.mjs';\nconst uiLib={criarRotinaUI};\n"+script.replace('const {catalogoRotina,dataDemo,mockRotina}=rotFixture;',''))
