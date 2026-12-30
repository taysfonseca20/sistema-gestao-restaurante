import {criarRotinaUI} from '../js/rotina-ui.js';
import {catalogoRotina,dataDemo,mockRotina} from '../tests/fixtures/rotina-demo.mjs';
const uiLib={criarRotinaUI};

const app=document.querySelector('#app');
const notify=x=>{const el=document.querySelector('#aviso');el.textContent=x;el.hidden=false;clearTimeout(window.nt);window.nt=setTimeout(()=>el.hidden=true,5000)};
const ui=uiLib.criarRotinaUI({root:app,getContext:()=>({empresa:'ficticia',papel:'dono',dados:catalogoRotina,dataDemo}),notify,api:mockRotina()});
const nav=[['painel','Visão do dia','⌂'],['cardapio','Cardápio','▤'],['compra','Compras e notas','▧'],['producao','Produção','◷'],['sobra','Sobras','◉'],['preco','Preços e custos','R$'],['planejamento','Planejar amanhã','＋']];
function render(){const view=location.hash.split('/')[2]||'painel';document.querySelector('#nav').innerHTML=nav.map(([k,n,i])=>'<a class="nav-link '+(k===view?'active':'')+'" href="#/rotina/'+k+'"><span>'+i+'</span>'+n+'</a>').join('');ui.render('rotina/'+view);window.scrollTo(0,0)}
window.addEventListener('hashchange',()=>{if(location.hash==='#/fechamento'){notify('Esta prévia simula a seção Rotina. O fechamento real está preservado na Fase 2A.');location.hash='#/rotina/painel';return;}render()});
document.querySelector('#tema').addEventListener('change',e=>document.documentElement.dataset.tema=e.target.value);render();
