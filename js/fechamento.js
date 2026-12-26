// Regras da Fase 2A, sem dependência de interface ou rede.
import {reaisParaCentavos} from './money.js?v=20261226-2a';
export const MAX=10000000000;
export const MEIOS=['Dinheiro','Pix','Crédito','Débito','Vale-alimentação','Vale-refeição','Benefício','Outro'];
export const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const valido=v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX;
export function centavos(s){const n=reaisParaCentavos(s);return valido(n)?n:null}
export const dataValida=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export const dataHoje=(tz='America/Sao_Paulo')=>{try{return new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}catch{return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}};
export function taxaCentavos(bruto,desconto,bp){if(!valido(bruto)||!valido(desconto)||desconto>bruto||!Number.isInteger(bp)||bp<0||bp>10000)return null;return Number((BigInt(bruto-desconto)*BigInt(bp)+5000n)/10000n)}
export const id=()=>crypto.randomUUID();
export const novo=(ponto,data)=>({id:null,ponto_id:ponto,data,revisao:0,status:'rascunho',abertura:null,abertura_origem:'',contado:null,suprimentos:0,retiradas:0,justificativa:'',vendas_confirmadas:false,despesas_confirmadas:false,vendas:[],despesas:[],produtos:[],documentos:[]});
export const modulo=(m)=>{let n=norm(m);if(n==='dinheiro')return'Dinheiro';if(n.includes('pix'))return'Pix';if(n.includes('credito'))return'Crédito';if(n.includes('debito'))return'Débito';if(n==='vale alimentacao'||n==='alimentacao'||n==='va')return'Vale-alimentação';if(n==='vale refeicao'||n==='refeicao'||n==='vr')return'Vale-refeição';if(n.includes('vale')||n.includes('ticket')||n==='beneficio')return'Benefício';return'Outro'};
const split=x=>String(x??'').split(/[,;\/]+/).map(norm).filter(Boolean);
export const ativos=a=>(a||[]).filter(x=>x.status!=='inativo');
export function equipamentos(c,p){let ponto=ativos(c.pontos).find(o=>o.id===p);return ativos(c.equipamentos).filter(e=>ponto&&[ponto.id,ponto.nome,ponto.codigo].some(x=>x&&norm(x)===norm(e.ponto)))}
export function compatibilidade(c,p,v){
 if(!MEIOS.includes(v.meio))return false;
 if(v.meio==='Dinheiro')return !v.equipamento_id&&!v.beneficio_id;
 if(!v.equipamento_id)return ['Pix','Outro'].includes(v.meio)&&!v.beneficio_id;
 const e=equipamentos(c,p).find(a=>a.id===v.equipamento_id);if(!e)return false;
 const mods=split(e.modalidades), ben=ativos(c.beneficios).find(b=>b.id===v.beneficio_id);
 if(v.meio==='Benefício'||v.meio.startsWith('Vale-'))return !!ben&&split(e.beneficios).some(x=>[ben.nome,ben.codigo,ben.id].some(a=>a&&norm(a)===x));
 return !v.beneficio_id&&mods.some(x=>modulo(x)===v.meio)
}
export function condicoes(c,equip,meio,beneficio,data){
 const e=ativos(c.equipamentos).find(x=>x.id===equip);if(!e)return [];
 const b=ativos(c.beneficios).find(x=>x.id===beneficio);
 return ativos(c.condicoes).filter(t=>[e.id,e.nome,e.codigo].some(x=>x&&norm(x)===norm(t.equipamento))&&(b?[b.nome,b.codigo].some(x=>x&&norm(x)===norm(t.modalidade)):modulo(t.modalidade)===meio)&&t.taxa!==null&&t.taxa!==undefined&&Number.isFinite(Number(t.taxa))&&Number(t.taxa)>=0&&Number(t.taxa)<=100&&(!t.vigenciaInicio||t.vigenciaInicio<=data)&&(!t.vigenciaFim||t.vigenciaFim>=data));
}
export function liquido(v){if(![v.bruto,v.desconto,v.taxa,v.juros,v.tributo].every(valido))return null;let x=v.bruto-v.desconto-v.taxa-v.juros-v.tributo;return x>=0?x:null}
export function calcular(f){
 let s={bruto:0,descontos:0,taxas:0,juros:0,tributos:0,liquido:0,recebido:0,dinheiro:0,pix:0,aReceber:0,despesas:0,pagas:0,pendentes:0,despesasDinheiro:0,custos:0,receitaProdutos:0,despesasDiretas:0,compras:0,compartilhadas:0,esperado:null,diferenca:null,resultadoParcial:null,incompleto:false,custosCompletos:false};
 for(const v of f.vendas){if(!valido(v.bruto)){s.incompleto=true;continue} s.bruto+=v.bruto;s.descontos+=v.desconto??0;s.taxas+=v.taxa??0;s.juros+=v.juros??0;s.tributos+=v.tributo??0;let l=liquido(v);if(l===null){s.incompleto=true;continue}s.liquido+=l;let r=v.recebido;if(!valido(r)||r>l||(r>0&&!dataValida(v.data_recebimento))){s.incompleto=true;continue}if(r>0&&v.data_recebimento===f.data){s.recebido+=r;if(v.meio==='Dinheiro')s.dinheiro+=r;if(v.meio==='Pix')s.pix+=r} s.aReceber+=l-r}
 for(const d of f.despesas){if(!valido(d.valor)||!valido(d.pago)||d.pago>d.valor){s.incompleto=true;continue}s.despesas+=d.valor;s.pendentes+=d.valor-d.pago;if(d.pago>0&&d.data_pagamento===f.data){s.pagas+=d.pago;if(d.meio==='Dinheiro')s.despesasDinheiro+=d.pago}if(d.natureza==='direta')s.despesasDiretas+=d.valor;else if(d.natureza==='insumo')s.compras+=d.valor;else s.compartilhadas+=d.valor}
 let custos=true;
 for(const p of f.produtos){if(!Number.isSafeInteger(p.quantidade)||p.quantidade<=0||p.quantidade>100000||!valido(p.preco)){custos=false;continue}s.receitaProdutos+=p.quantidade*p.preco;if(!valido(p.custo)){custos=false;continue}s.custos+=p.quantidade*p.custo}
 if([f.abertura,f.suprimentos,f.retiradas].every(valido)){s.esperado=f.abertura+s.dinheiro+f.suprimentos-f.retiradas-s.despesasDinheiro;if(valido(f.contado))s.diferenca=f.contado-s.esperado}
 s.custosCompletos=f.produtos.length>0&&custos&&s.receitaProdutos===s.bruto&&!s.incompleto;
 if(s.custosCompletos)s.resultadoParcial=s.liquido-s.custos-s.despesasDiretas;
 return s;
}
export function validar(f,c,concluir=false){
 const errors=[];if(!dataValida(f.data)||!ativos(c.pontos).some(p=>p.id===f.ponto_id))errors.push('Escolha um ponto cadastrado e uma data válida.');
 const docs=new Set(),origens=new Set(),ids=new Set(),modes=new Map();
 for(const d of f.documentos){if(!/^[a-f0-9]{64}$/.test(d.hash)||docs.has(d.hash))errors.push('Comprovante repetido ou inválido.');docs.add(d.hash)}
 for(const v of f.vendas){if(ids.has(v.id))errors.push('Venda duplicada.');ids.add(v.id);if(!compatibilidade(c,f.ponto_id,v))errors.push('Maquininha ou benefício incompatível com o ponto.');if(!valido(v.bruto)||!valido(v.desconto)||v.desconto>v.bruto)errors.push('Confira o valor bruto e desconto.');if([v.taxa,v.juros,v.tributo].some(x=>x!==null&&!valido(x)))errors.push('Descontos ou taxas inválidos.');if(v.doc_hash&&!docs.has(v.doc_hash))errors.push('Origem do comprovante não encontrada.');if(v.doc_hash){let k=v.doc_hash+':'+v.doc_linha;if(!v.doc_linha||origens.has(k))errors.push('Linha do documento já utilizada.');origens.add(k)}let k=[v.equipamento_id||'-',v.meio,v.beneficio_id||'-'].join('|');let prev=modes.get(k);if(prev&&(prev==='resumo'||v.tipo==='resumo'))errors.push('Não misture totais de relatório com transações da mesma maquininha/modalidade.');modes.set(k,v.tipo);if(v.taxa_fonte==='contrato'&&v.taxa!==taxaCentavos(v.bruto,v.desconto,v.taxa_bp))errors.push('Taxa contratual divergente.');if(concluir&&(liquido(v)===null||!valido(v.recebido)||v.recebido>liquido(v)||v.recebido>0&&!dataValida(v.data_recebimento)||!v.taxa_fonte||v.meio!=='Dinheiro'&&v.recebido>0&&!v.conta_id))errors.push('Revise taxas e recebimentos de cada venda.');if(v.meio==='Dinheiro'&&(v.taxa!==0||v.recebido!==liquido(v)||v.data_recebimento!==f.data))errors.push('Recebimento em dinheiro precisa coincidir com a venda líquida do dia.')}
 for(const d of f.despesas){if(ids.has(d.id))errors.push('Registro duplicado.');ids.add(d.id);if(!valido(d.valor)||!valido(d.pago)||d.pago>d.valor||!d.descricao?.trim()||!['direta','insumo','compartilhada'].includes(d.natureza))errors.push('Revise despesas.');if(d.doc_hash){let k=d.doc_hash+':'+d.doc_linha;if(!docs.has(d.doc_hash)||!d.doc_linha||origens.has(k))errors.push('Comprovante de despesa repetido ou inválido.');origens.add(k)}if(d.pago>0&&(!dataValida(d.data_pagamento)||!d.meio||d.meio!=='Dinheiro'&&!d.conta_id))errors.push('Informe a data, meio e conta do pagamento.');if(concluir&&d.pago<d.valor&&!dataValida(d.vencimento))errors.push('Informe o vencimento das despesas pendentes.')}
 const s=calcular(f);if(concluir){if(!f.vendas_confirmadas||!f.despesas_confirmadas)errors.push('Confirme vendas e despesas, inclusive quando forem zero.');if(s.incompleto||s.esperado===null||s.diferenca===null||!f.abertura_origem?.trim())errors.push('Complete a conferência do caixa e valores pendentes.');if(s.diferenca!==null&&s.diferenca!==0&&!f.justificativa?.trim())errors.push('Justifique a diferença no caixa.')}
 return [...new Set(errors)]
}
export function resumir(lista,pontos,data){const fechados=lista.filter(f=>f.status==='concluido'),s={bruto:0,liquido:0,recebido:0,aReceber:0,despesas:0,pagas:0,pendentes:0,taxas:0,tributos:0,diferenca:0,resultadoParcial:0,resultadoCompleto:true};for(const f of fechados){const r=f.resumo||calcular(f);for(const k of Object.keys(s))if(!['resultadoCompleto','resultadoParcial'].includes(k))s[k]+=r[k]??0;if(r.resultadoParcial===null||r.resultadoParcial===undefined)s.resultadoCompleto=false;else s.resultadoParcial+=r.resultadoParcial}return {s,fechados:fechados.length,total:pontos.length,completo:fechados.length===pontos.length&&pontos.length>0}}
export function csvSeguro(v){let s=String(v??'');if(/^[\s]*[=+@\-\t\r]/.test(s)&&!/^[-+]?\d+(?:[.,]\d+)?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
