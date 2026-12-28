// Perfil de planejamento: somente expectativas, não movimentos, vendas ou saldos.
// O texto antigo continua em empresa.capacidade e empresa.modeloComercial.
const CAP=1000000;
export const TIPOS=[['marmitas','Marmitas'],['pratos','Pratos feitos'],['buffet','Buffet / self-service'],['lanches','Lanches'],['sobremesas','Sobremesas'],['refrigerantes','Refrigerantes'],['outrasBebidas','Outras bebidas'],['outros','Outros produtos']];
export const CANAIS=[['loja','Loja física / consumo no local'],['retirada','Retirada no balcão'],['externos','Pontos externos'],['delivery','Delivery próprio'],['aplicativos','Aplicativos de entrega'],['empresas','Fornecimento para empresas'],['eventos','Eventos e encomendas'],['outros','Outros canais']];
const TAMANHOS=[['lata350','350 mL / lata'],['garrafa600','600 mL'],['garrafa1000','1 L'],['garrafa1500','1,5 L'],['garrafa2000','2 L'],['outros','Outros tamanhos']];
const scalar=[['capacidadeRefeicoesDia','Capacidade total de refeições por dia'],['capacidadeMarmitasDia','Marmitas por dia'],['capacidadePratosDia','Pratos feitos por dia'],['capacidadeOutrasDia','Outras refeições por dia'],['refrigerantesDia','Refrigerantes previstos por dia'],['outrasBebidasDia','Outras bebidas previstas por dia']];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ni=v=>Number.isSafeInteger(v)&&v>=0&&v<=CAP?v:null;
const known=(list,options)=>Array.isArray(list)?options.map(([id])=>id).filter(id=>list.includes(id)):[];
const validText=v=>typeof v==='string'?v.slice(0,300):'';
const activePoints=d=>{const seen=new Set();return (Array.isArray(d)?d:[]).filter(p=>p&&p.status!=='inativo'&&typeof p.id==='string'&&p.id.length&&p.id.length<=200&&!seen.has(p.id)&&seen.add(p.id));};
export function perfilAtual(empresa={}){
 const raw=empresa?.perfilOperacional?.valor;
 const p=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const sizes=p.refrigerantesPorTamanho&&typeof p.refrigerantesPorTamanho==='object'?p.refrigerantesPorTamanho:{};
 return {versao:1,...Object.fromEntries(scalar.map(([k])=>[k,ni(p[k])])),produtos:known(p.produtos,TIPOS),canais:known(p.canais,CANAIS),outrosProdutos:validText(p.outrosProdutos),outrosCanais:validText(p.outrosCanais),outrosTamanhos:validText(p.outrosTamanhos),refrigerantesPorTamanho:Object.fromEntries(TAMANHOS.map(([k])=>[k,ni(sizes[k])])),pontos:Array.isArray(p.pontos)?p.pontos.filter(x=>x&&typeof x.id==='string'&&x.id.length<=200).map(x=>({id:x.id,refeicoesDia:ni(x.refeicoesDia),refrigerantesDia:ni(x.refrigerantesDia)})):[]};
}
function quantidade(fd,k,rotulo){
 const raw=String(fd.get(k)??'').trim();
 if(raw==='')return null;
 if(!/^\d{1,7}$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)>CAP)throw Error('Informe uma quantidade inteira entre 0 e 1.000.000 em '+rotulo+'.');
 return Number(raw);
}
function somaConferida(total,partes,erro){
 if(total!==null&&partes.reduce((s,x)=>s+(x??0),0)>total)throw Error(erro);
}
const textInput=(name,label,v,placeholder='')=>'<label class="field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" maxlength="300" value="'+esc(v)+'" placeholder="'+esc(placeholder)+'"></label>';
const numInput=(name,label,v,placeholder='')=>'<label class="field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" type="number" min="0" max="'+CAP+'" step="1" inputmode="numeric" value="'+esc(ni(v)??'')+'" placeholder="'+esc(placeholder)+'"></label>';
const checkbox=(name,options,chosen)=>options.map(([id,l])=>'<label class="check-option"><input type="checkbox" name="'+name+'" value="'+id+'" '+(chosen.includes(id)?'checked':'')+'> '+esc(l)+'</label>').join('');
export function lerPerfilOperacional(fd,empresa={},pontos=[]){
 const prev=perfilAtual(empresa),list=activePoints(pontos),p={versao:1};
 for(const [k,l] of scalar)p[k]=quantidade(fd,'op_'+k,l);
 for(const [key,opts] of [['produtos',TIPOS],['canais',CANAIS]])p[key]=known(fd.getAll('op_'+key).map(String),opts);
 for(const k of ['outrosProdutos','outrosCanais','outrosTamanhos'])p[k]=String(fd.get('op_'+k)??'').trim().slice(0,300);
 p.refrigerantesPorTamanho=Object.fromEntries(TAMANHOS.map(([k,l])=>[k,quantidade(fd,'op_refri_'+k,l)]));
 // Manter os detalhes de pontos inativos fora do plano atual, sem alterar cadastro nem IDs.
 const ids=new Set(list.map(x=>x.id));
 p.pontos=prev.pontos.filter(x=>!ids.has(x.id));
 const current=list.map(x=>({id:x.id,refeicoesDia:quantidade(fd,'op_ponto_ref_'+x.id,'refeições de '+String(x.nome||'ponto')),refrigerantesDia:quantidade(fd,'op_ponto_beb_'+x.id,'refrigerantes de '+String(x.nome||'ponto'))}));
 p.pontos.push(...current.filter(x=>x.refeicoesDia!==null||x.refrigerantesDia!==null));
 somaConferida(p.capacidadeRefeicoesDia,[p.capacidadeMarmitasDia,p.capacidadePratosDia,p.capacidadeOutrasDia],'A soma das categorias de refeições não pode ultrapassar a capacidade total.');
 somaConferida(p.refrigerantesDia,Object.values(p.refrigerantesPorTamanho),'A soma dos tamanhos não pode ultrapassar o total previsto de refrigerantes.');
 somaConferida(p.capacidadeRefeicoesDia,current.map(x=>x.refeicoesDia),'A distribuição planejada de refeições entre os pontos excede a capacidade total.');
 somaConferida(p.refrigerantesDia,current.map(x=>x.refrigerantesDia),'A distribuição planejada de refrigerantes entre os pontos excede o total previsto.');
 return p;
}
export function atualizarPerfilOperacional(empresa,fd,pontos){
 const p=lerPerfilOperacional(fd,empresa,pontos);
 const preenchido=scalar.some(([k])=>p[k]!==null)||p.produtos.length||p.canais.length||p.outrosProdutos||p.outrosCanais||p.outrosTamanhos||Object.values(p.refrigerantesPorTamanho).some(v=>v!==null)||p.pontos.length;
 // Não sobrescreve os valores históricos importados, nem cria perfil vazio sem necessidade.
 const anterior=empresa?.perfilOperacional;
 if(!preenchido&&!anterior)return {...empresa};
 if(anterior&&JSON.stringify(perfilAtual(empresa))===JSON.stringify(p))return {...empresa};
 return {...empresa,perfilOperacional:{valor:p,status:preenchido?'confirmado':'nao_informado'}};
}
export function formularioPerfilOperacional(empresa={},pontos=[]){
 const p=perfilAtual(empresa),list=activePoints(pontos);
 const n=(k,l,h)=>numInput('op_'+k,l,p[k],h);
 return '<section class="section" aria-labelledby="op-title"><h2 id="op-title">Produção e comercialização</h2><p class="muted">Informe a capacidade e a previsão de um dia normal. Não são vendas realizadas; deixe em branco o que ainda não souber.</p>'+
 '<div class="fields section">'+n('capacidadeRefeicoesDia','Capacidade total de refeições por dia','Ex.: 300')+n('refrigerantesDia','Refrigerantes previstos por dia (todos os tamanhos)','Ex.: 50')+n('outrasBebidasDia','Outras bebidas previstas por dia','Opcional')+'</div>'+
 '<fieldset class="field field-multi section"><legend>O que você comercializa?</legend><div class="fields">'+checkbox('op_produtos',TIPOS,p.produtos)+'</div>'+textInput('op_outrosProdutos','Outros produtos (opcional)',p.outrosProdutos)+'</fieldset>'+
 '<fieldset class="field field-multi section"><legend>Como você vende?</legend><div class="fields">'+checkbox('op_canais',CANAIS,p.canais)+'</div>'+textInput('op_outrosCanais','Outros canais (opcional)',p.outrosCanais)+'</fieldset>'+
 '<details class="preview-group"><summary>Detalhar capacidade por tipo de refeição (opcional)</summary><p class="muted">Marmitas, pratos e outras refeições são partes do total acima, não quantidades adicionais.</p><div class="fields section">'+n('capacidadeMarmitasDia','Marmitas por dia')+n('capacidadePratosDia','Pratos feitos por dia')+n('capacidadeOutrasDia','Outras refeições por dia')+'</div></details>'+
 '<details class="preview-group"><summary>Detalhar refrigerantes por tamanho (opcional)</summary><p class="muted">Informe a previsão por apresentação, sem repetir a quantidade geral. Cadastre os preços de compra e venda de cada produto em Produtos e preços.</p><div class="fields section">'+TAMANHOS.map(([k,l])=>numInput('op_refri_'+k,l,p.refrigerantesPorTamanho[k])).join('')+textInput('op_outrosTamanhos','Quais outros tamanhos?',p.outrosTamanhos)+'</div></details>'+
 '<details class="preview-group"><summary>Distribuição planejada por ponto de venda · '+list.length+' ponto(s) cadastrado(s)</summary><p class="muted">Se quiser, indique quanto pretende destinar a cada unidade. São partes dos totais, não novas vendas.</p>'+(list.length?list.map(x=>{const saved=p.pontos.find(y=>y.id===x.id)||{};return '<div class="section"><h3>'+esc(x.nome||'Ponto de venda')+'</h3><div class="fields">'+numInput('op_ponto_ref_'+x.id,'Refeições planejadas/dia',saved.refeicoesDia)+numInput('op_ponto_beb_'+x.id,'Refrigerantes planejados/dia',saved.refrigerantesDia)+'</div></div>'}).join(''):'<p class="muted">Cadastre os pontos de venda primeiro. Você pode voltar para preencher depois.</p>')+'</details><p class="muted section">Para definir preços e custos por tamanho, acesse <a href="#/cadastro/produtos">Produtos e preços</a>.</p></section>';
}
