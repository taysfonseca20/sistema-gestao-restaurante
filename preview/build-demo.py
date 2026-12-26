from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
out=root.parent/'output'
out.mkdir(exist_ok=True)
def source(path):
 s=(root/path).read_text()
 return re.sub(r'^import .*?;\s*$', '',s,flags=re.M).replace('export ','')
def wrap(path, name, uses, exports, transform=lambda x:x):
 s=transform(source(path))
 return 'const '+name+'=(()=>{'+uses+'\n'+s+'\nreturn {'+exports+'};})();\n'
bound=wrap('js/money.js','moneyLib','','reaisParaCentavos')
bound+=wrap('js/fechamento.js','finLib','const {reaisParaCentavos}=moneyLib;','novo,calcular,validar,dataHoje,dataValida,centavos,MEIOS,ativos,equipamentos,compatibilidade,condicoes,taxaCentavos,id,modulo,norm,resumir,csvSeguro')
bound+=wrap('js/importar.js','importLib','const {reaisParaCentavos}=moneyLib; const corAceitavel=()=>false;','lerEstrutura')
# Standalone preview can parse structured documents, but file:// cannot load
# the bundled browser OCR worker/PDF assets. Never simulate a successful read.
def standalone(s):
 s=s.replace("parsed=await image(file,bytes,progress,signal)", "parsed={lines:[],confidence:0}")
 s=s.replace("parsed=await pdf(bytes,progress,signal)", "throw Error('PDF e OCR automático precisam da prévia hospedada. Nesta demonstração, use TXT, CSV, Word, Excel ou digitação manual.')")
 return s
bound+=wrap('js/comprovantes.js','docLib','const {lerEstrutura}=importLib;const {centavos,norm,modulo}=finLib;','lerComprovante',standalone)
bound+=wrap('js/fechamento-ui.js','uiLib','const {novo,calcular,validar,dataHoje,dataValida,centavos,MEIOS,ativos,equipamentos,compatibilidade,condicoes,taxaCentavos,id,modulo,norm,resumir,csvSeguro}=finLib; const {lerComprovante}=docLib;const remote=null;','criarFechamentoUI')
bound+=wrap('tests/fixtures/fechamento-demo.mjs','fixture','const {novo,calcular}=finLib;','catalogo,dataDemo,fechamentos,mockApi')
script="""
const {catalogo,dataDemo,mockApi}=fixture;
const app=document.getElementById('app'), aviso=document.getElementById('aviso');
const notify=x=>{aviso.textContent=x;aviso.hidden=false;clearTimeout(window.noticeTimer);window.noticeTimer=setTimeout(()=>aviso.hidden=true,5500)};
const ui=uiLib.criarFechamentoUI({root:app,notify,getContext:()=>({empresa:'demo',papel:'dono',dados:catalogo,dataDemo}),api:mockApi(),preview:true});
const menu=[['Visão geral','inicio','⌂'],['Cadastros','cadastro','▦'],['Fechamento diário','fechamento','▤'],['Histórico e relatórios','historico','▥'],['Diagnóstico','diagnostico','↗'],['Configurações','configuracoes','⚙']];
const names={pontos:'Pontos de venda',equipamentos:'Maquininhas',produtos:'Produtos e preços',beneficios:'Benefícios e vales',condicoes:'Taxas e prazos',fornecedores:'Fornecedores',contas:'Contas financeiras',operadoras:'Operadoras',setores:'Setores internos',preparacao:'Histórico importado'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
function render(){const path=location.hash.slice(2)||'inicio',view=path.split('/')[0];document.getElementById('nav').innerHTML=menu.map(([t,k,i])=>'<a class="nav-link '+(view===k?'active':'')+'" href="#/'+k+'"><span aria-hidden="true">'+i+'</span> '+t+'</a>').join('');
document.getElementById('mobile').innerHTML=menu.filter(x=>['inicio','cadastro','fechamento','historico','configuracoes'].includes(x[1])).map(([t,k,i])=>'<a class="'+(view===k?'active':'')+'" href="#/'+k+'"><span aria-hidden="true">'+i+'</span>'+({inicio:'Início',cadastro:'Cadastro',fechamento:'Fechar',historico:'Histórico',configuracoes:'Ajustes'}[k])+'</a>').join('');
if(view==='fechamento'||view==='historico'){ui.render(view);return;}ui.leave();
if(view==='inicio'){app.innerHTML='<div class="pagehead"><div><h1>Visão geral</h1><p class="sub">Todos os dados do estabelecimento, em um único painel.</p></div></div>'+ui.home();return;}
if(view==='cadastro'){let k=path.split('/')[1]||'pontos';if(!names[k])k='pontos';let rows=catalogo[k]||[];app.innerHTML='<h1>Cadastros</h1><p class="sub">Dados fictícios para homologação.</p><div class="groupnav">'+Object.entries(names).map(([key,n])=>'<a class="'+(key===k?'active':'')+'" href="#/cadastro/'+key+'">'+n+'</a>').join('')+'</div><section class="panel section"><h2>'+names[k]+'</h2>'+(!rows.length?'<p class="muted">Sem registros fictícios desta categoria.</p>':rows.map(r=>'<div class="listrow"><div><strong>'+esc(r.nome||'Registro importado')+'</strong><p class="muted">'+esc(r.codigo||r.modalidades||r.ponto||'')+'</p></div><div>'+(r.precoCentavos!=null?br(r.precoCentavos)+' · custo '+br(r.custoCentavos):r.valorCentavos!=null?br(r.valorCentavos):'')+'</div></div>').join(''))+'</section>';return;}
if(view==='diagnostico'){app.innerHTML='<h1>Diagnóstico</h1><p class="sub">Margem antes de despesas, taxas e tributos.</p><div class="panel section"><h2>Produtos e custos</h2>'+catalogo.produtos.map(p=>'<div class="listrow"><div><strong>'+esc(p.nome)+'</strong><p>Venda '+br(p.precoCentavos)+' · custo '+br(p.custoCentavos)+'</p></div><strong>'+br(p.precoCentavos-p.custoCentavos)+'</strong></div>').join('')+'</div>';return;}
app.innerHTML='<h1>Configurações</h1><p class="sub">Experimente os temas da interface.</p><div class="panel section"><h2>Tema</h2><div class="groupnav">'+[['acolhedor','Aconchego'],['rose','Rosé'],['botanico','Botânico'],['lavanda','Lavanda'],['minimalista','Minimalista'],['executivo','Executivo'],['dark','Dark']].map(([k,n])=>'<button class="btn secondary" data-theme="'+k+'">'+n+'</button>').join('')+'</div></div><div class="panel section"><h2>Segurança</h2><p>Prévia isolada: não solicita senha, não acessa Supabase e não grava dados reais.</p></div>';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-theme]');if(b){document.documentElement.dataset.tema=b.dataset.theme;notify('Tema alterado na prévia.')}});window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});render();
"""
css=(root/'css/temas.css').read_text()+(root/'css/app.css').read_text()+"""
.demo-banner{padding:8px 14px;font-size:.8rem;text-align:center;background:var(--tom);color:var(--texto);border-bottom:1px solid var(--borda)}.demo-banner strong{font-weight:700}.demo-brand{font-family:Georgia,serif;font-size:1.3rem;font-weight:bold;padding:22px 10px;color:#fff}.nav-link span{width:20px;text-align:center;font-size:1.15rem}.demo-company{font-weight:700}.barra a>span{font-size:1.2rem}.demo-footer{padding:20px;font-size:.8rem;opacity:.85}.demo-description{font-size:.8rem;max-width:900px;margin:0 auto 15px;padding:8px 12px;color:var(--texto-suave)}"""
header='''<!doctype html><html lang="pt-BR" data-tema="acolhedor"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Gestão Restaurante – prévia funcional</title><style>'''
body='''</style></head><body><div id="shell"><aside id="lateral"><div class="demo-brand">Gestão<br>Restaurante</div><nav id="nav" class="nav-group"></nav><div class="lateral-bottom demo-footer">Ambiente de demonstração</div></aside><section id="workspace"><header class="topo"><div class="company-switch demo-company">Essência &amp; Sabor</div><span class="tag ok">Dados fictícios · prévia</span></header><div class="demo-banner"><strong>Teste sem risco:</strong> 18/12/2026 · alterações duram apenas nesta sessão. OCR automático e PDF exigem a versão hospedada.</div><main id="app" tabindex="-1"></main></section></div><nav id="mobile" class="barra"></nav><div id="aviso" role="status" hidden></div><script type="module">'''
html=header+css+body+bound+script+'</script></body></html>'
(out/'Previa_Funcional_Gestao_Restaurante_Fase_2A.html').write_text(html)
(out/'preview-check.mjs').write_text(bound+script)

# Hosted preview for browser tests on a local origin, with the real OCR module.
hosted_script=script.replace("const {catalogo,dataDemo,mockApi}=fixture;","")
hosted_script="import {criarFechamentoUI} from '../js/fechamento-ui.js';\nimport {catalogo,dataDemo,mockApi} from '../tests/fixtures/fechamento-demo.mjs';\nconst uiLib={criarFechamentoUI};\n"+hosted_script
(root/'preview/hosted.mjs').write_text(hosted_script)
hosted_header=header.replace("script-src 'unsafe-inline'","script-src 'self' 'wasm-unsafe-eval'").replace("connect-src 'none'","connect-src 'self'; worker-src 'self' blob:").replace("default-src 'none'","default-src 'self'")
hosted_body=body.replace("OCR automático e PDF exigem a versão hospedada.","OCR e importação são locais; nenhum dado real é utilizado.").replace('<script type="module">','<script type="module" src="./hosted.mjs">')
(root/'preview/hosted.html').write_text(hosted_header+css+hosted_body+'</script></body></html>')
