// Fase 2B — cálculos puros. Centavos e milésimos de unidade; sem inventar valores.
import {norm} from './fechamento.js?v=20261226-2b';
export const tipos=['cardapio','compra','producao','sobra','preco','planejamento'];
export const unidades=['un','fardo','caixa','kg','g','L','mL','porção'];
export const uuid=()=>crypto.randomUUID();
export const inteiro=(v,min=0,max=10000000000)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function miles(v){const s=String(v??'').trim().replace(',','.');if(!/^\d{1,8}(\.\d{1,3})?$/.test(s))return null;let [a,b='']=s.split('.');let x=Number(a)*1000+Number(b.padEnd(3,'0'));return inteiro(x)?x:null}
export function base(q,u,f=1){if(!inteiro(q)||!unidades.includes(u))return null;let k=['kg','L'].includes(u)?1000:['fardo','caixa'].includes(u)?f:1;if(!inteiro(k,1,100000)||!Number.isSafeInteger(q*k))return null;return {q:q*k,u:['kg','g'].includes(u)?'g':['L','mL'].includes(u)?'mL':['fardo','caixa','un'].includes(u)?'un':u}}
export function proporcao(v,q,total){if(!inteiro(v)||!inteiro(q,0,1e15)||!inteiro(total,1,1e15)||q>total)return null;return Number((BigInt(v)*BigInt(q)+BigInt(total)/2n)/BigInt(total))}
export function ratear(v,pesos){if(!inteiro(v)||!pesos.every(n=>inteiro(n)))return null;const total=pesos.reduce((a,b)=>a+b,0);if(!total)return v===0?pesos.map(()=>0):null;let acum=0,prev=0;return pesos.map(p=>{acum+=p;let atual=proporcao(v,acum,total),x=atual-prev;prev=atual;return x})}
export function compraResumo(d){
 const itens=d.itens||[];let erros=[];
 if(!itens.length)erros.push('Informe os itens da nota.');
 let bases=itens.map(i=>base(i.quantidade_mil,i.unidade,i.embalagem));
 let liq=itens.map(i=>inteiro(i.valor_bruto)&&inteiro(i.desconto)&&i.desconto<=i.valor_bruto?i.valor_bruto-i.desconto:null);
 if(liq.some(x=>x===null)||bases.some(b=>!b||b.q===0)||itens.some(i=>!i.nome?.trim()))erros.push('Confira nome, quantidade, embalagem e valores de cada item.');
 if(!inteiro(d.desconto)||!inteiro(d.frete)||!inteiro(d.total)||!inteiro(d.pago)||d.pago>d.total)erros.push('Confira desconto, frete, total impresso e pagamento.');
 if(erros.length)return {erros,itens:[],total:null};
 let soma=liq.reduce((a,b)=>a+b,0);if(d.desconto>soma)erros.push('Desconto excede soma de itens.');
 let desc=ratear(d.desconto,liq),frete=ratear(d.frete,liq);if(!desc||!frete)erros.push('Não foi possível distribuir desconto/frete.');
 let total=soma-d.desconto+d.frete;if(total!==d.total)erros.push('A soma da nota não corresponde ao total impresso. Revise antes de confirmar.');
 if(erros.length)return {erros,itens:[],total};
 return {erros,total,pago:d.pago,pendente:total-d.pago,itens:itens.map((i,k)=>{let custo=liq[k]-desc[k]+frete[k];return {id:i.id,produto_id:i.produto_id||null,nome:i.nome,quantidade_base_mil:bases[k].q,unidade_base:bases[k].u,custo_total:custo,custo_unitario:Number((BigInt(custo)*1000n+BigInt(bases[k].q)/2n)/BigInt(bases[k].q))}})}
}
export function custoParcial(item,q,u){const t=base(q,u);if(!item||!t||t.u!==item.unidade_base||t.q>item.quantidade_base_mil)return null;return proporcao(item.custo_total,t.q,item.quantidade_base_mil)}
export function producaoResumo(d){let q=d.produzido_mil,dist=d.distribuicoes||[],ings=d.ingredientes||[],erros=[];if(!inteiro(q,1)||!unidades.includes(d.unidade)||['fardo','caixa'].includes(d.unidade))erros.push('Confira quantidade e unidade produzida.');
 if(dist.some(x=>!x.ponto_id||!inteiro(x.quantidade_mil,1))||new Set(dist.map(x=>x.ponto_id)).size!==dist.length)erros.push('Distribuição inválida ou unidade repetida.');
 let total=dist.reduce((s,x)=>s+(x.quantidade_mil||0),0);if(!inteiro(d.perda_mil)||total+d.perda_mil>q)erros.push('Distribuição e perda excedem produção.');
 if(ings.some(i=>!i.nome?.trim()||!base(i.quantidade_mil,i.unidade)||!inteiro(i.quantidade_mil,1)||!['confirmado','estimado','ausente'].includes(i.qualidade)||i.qualidade!=='ausente'&&(!inteiro(i.custo_centavos)||!i.origem?.trim())))erros.push('Confira ingredientes, quantidade e origem do custo.');
 let custo=ings.length&&ings.every(i=>i.qualidade!=='ausente'&&inteiro(i.custo_centavos))?ings.reduce((s,i)=>s+i.custo_centavos,0):null;
 let valores=custo!==null&&!erros.length?ratear(custo,[...dist.map(x=>x.quantidade_mil),d.perda_mil,q-total-d.perda_mil]):null;
 return {erros,custo,qualidade:custo===null?'ausente':ings.some(x=>x.qualidade==='estimado')?'estimado':'confirmado',distribuido_mil:total,saldo_mil:inteiro(q)?Math.max(0,q-total-d.perda_mil):null,perda_custo:valores?.[dist.length]??null,distribuicoes:dist.map((x,k)=>({...x,custo:valores?.[k]??null}))}
}
export function sobraElegivel(d,dia){return d.destino==='elegivel'&&d.liberado===true&&inteiro(d.quantidade_mil,1)&&['medido','estimado'].includes(d.medicao)&&!!d.condicao?.trim()&&!!d.conservacao?.trim()&&!!d.responsavel?.trim()&&!!d.lote?.trim()&&!!d.data_preparo&&!!d.validade&&d.validade>=dia&&d.data_preparo<=dia&&d.estado!=='devolvido'}
export function diagnosticoVenda(v,custo,qualidade){if(!inteiro(v?.quantidade)||!inteiro(v?.preco))return {receita:null,custo:null,margem:null,qualidade:'ausente'};let receita=v.quantidade*v.preco;if(!inteiro(custo))return {receita,custo:null,margem:null,qualidade:'ausente'};return {receita,custo:v.quantidade*custo,margem:receita-v.quantidade*custo,margemUnit:v.preco-custo,qualidade}}
export function precoEfetivo(regs,produto,ponto,dia){let a=regs.filter(r=>r.tipo==='preco'&&r.status==='confirmado'&&r.dados.produto_id===produto&&r.data<=dia&&(r.ponto_id===ponto||r.ponto_id==='*'));return a.sort((x,y)=>(y.ponto_id===ponto?1:0)-(x.ponto_id===ponto?1:0)||y.data.localeCompare(x.data)||y.revisao-x.revisao)[0]||null}
export function alertas(regs,dia,limite=10){
 let a=[];const compras=regs.filter(r=>r.tipo==='compra'&&r.status==='confirmado').sort((x,y)=>x.data.localeCompare(y.data));let prev=new Map();
 for(const r of compras)for(const i of r.resumo?.itens||[]){let k=i.produto_id||norm(i.nome),o=prev.get(k);if(o&&o.unidade_base===i.unidade_base&&i.custo_total/i.quantidade_base_mil>o.custo_total/o.quantidade_base_mil&&r.data===dia)a.push('Custo de compra aumentou: '+i.nome);if(o&&o.unidade_base!==i.unidade_base)a.push('Confira a embalagem/unidade de '+i.nome);prev.set(k,i)}
 for(const r of regs.filter(x=>x.data===dia&&x.status!=='cancelado')){if(r.tipo==='compra'&&(r.status==='rascunho'||!r.despesa_id))a.push('Compra aguardando revisão ou vínculo no fechamento.');if(r.tipo==='producao'){if(r.resumo?.custo==null)a.push('Produção sem custo completo: '+r.dados.nome);if(r.dados.produzido_mil>0&&100*r.dados.perda_mil/r.dados.produzido_mil>limite)a.push('Perda acima do limite: '+r.dados.nome)}if(r.tipo==='sobra'&&r.status==='confirmado'&&sobraElegivel(r.dados,dia))a.push('Sobra liberada para planejamento: '+r.dados.nome);if(r.tipo==='preco'&&r.dados.custo_centavos!=null&&r.dados.preco_centavos<r.dados.custo_centavos)a.push('Preço abaixo do custo: '+r.dados.nome)}
 return [...new Set(a)]
}
export function sugerirCompra({demanda_mil,unidade,produto_id,ponto,dia,registros,rendimento=100,pedidos_mil=null}){if(!inteiro(demanda_mil)||!inteiro(rendimento,1,100000)||!inteiro(pedidos_mil)||!produto_id||!ponto)return null;let b=base(demanda_mil,unidade);if(!b)return null;let anterior=new Date(dia+'T12:00:00Z');anterior.setUTCDate(anterior.getUTCDate()-1);let ontem=anterior.toISOString().slice(0,10);let eleg=registros.filter(r=>r.tipo==='sobra'&&r.status==='confirmado'&&r.ponto_id===ponto&&r.data===ontem&&r.dados.produto_id===produto_id&&r.dados.estado==='cru'&&sobraElegivel(r.dados,dia));let saldo=0;for(const r of eleg){let x=base(r.dados.quantidade_mil,r.dados.unidade);if(!x||x.u!==b.u)return null;saldo+=x.q}let ped=base(pedidos_mil,unidade);if(!ped)return null;let necessidade=Math.ceil(b.q*100/rendimento);return {necessidade_base_mil:necessidade,saldo_base_mil:saldo,pendente_base_mil:ped.q,comprar_base_mil:Math.max(0,necessidade-saldo-ped.q),unidade_base:b.u}}
export function validar(tipo,d,confirmar){let err=[];if(!tipos.includes(tipo)||!d||typeof d!=='object')return ['Registro inválido'];if(!confirmar)return err;
 if(tipo==='compra'){err.push(...compraResumo(d).erros);if(!d.fornecedor_id||!d.numero?.trim())err.push('Informe fornecedor e número/referência única da nota.');if(d.pago>0&&(!d.meio||!d.data_pagamento||d.meio!=='Dinheiro'&&!d.conta_id))err.push('Confirme pagamento, data e conta.');if(d.pago<d.total&&!d.vencimento)err.push('Informe vencimento da parte a pagar.')}
 if(tipo==='cardapio'&&!(d.itens||[]).some(i=>i.nome?.trim()))err.push('Informe pelo menos um item.');
 if(tipo==='producao'){err.push(...producaoResumo(d).erros);if(!d.nome?.trim()||!d.lote?.trim()||!d.estado)err.push('Informe produto/alimento, lote e estado.')}
 if(tipo==='sobra'){if(!d.nome?.trim()||!unidades.includes(d.unidade)||!['cru','preparado','devolvido'].includes(d.estado)||!['medido','estimado','ausente'].includes(d.medicao)||!['pendente','elegivel','devolucao','perda','descarte'].includes(d.destino))err.push('Confira identificação, estado e destino.');if(d.medicao==='ausente'?d.quantidade_mil!==null:!inteiro(d.quantidade_mil))err.push('Quantidade incompatível com tipo de medição.');if(d.destino==='elegivel'&&!sobraElegivel(d,d.data_preparo||'9999-99-99'))err.push('Liberação exige condições, lote, preparo, validade e responsável.');if(['perda','descarte','devolucao'].includes(d.destino)&&!d.motivo?.trim())err.push('Informe o motivo.');}
 if(tipo==='preco'&&(!d.produto_id||!d.nome?.trim()||!inteiro(d.preco_centavos)||!d.origem?.trim()||!unidades.includes(d.unidade)||!inteiro(d.embalagem,1,100000)))err.push('Informe produto, preço, embalagem e origem.');
 if(tipo==='planejamento'&&(!d.produto_id||!inteiro(d.demanda_mil)||!inteiro(d.rendimento,1,100000)||!unidades.includes(d.unidade)))err.push('Informe produto, demanda, unidade e rendimento.');
 return err
}
