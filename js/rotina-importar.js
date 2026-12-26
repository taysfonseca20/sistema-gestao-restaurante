import {lerDocumentoBruto} from './comprovantes.js?v=20261226-2b';
import {centavos,norm} from './fechamento.js?v=20261226-2b';
import {miles,uuid,unidades} from './rotina.js?v=20261226-2b';
const clean=x=>String(x??'').trim().slice(0,200);
const m=x=>centavos(clean(x).replace(/^R\$\s*/,'')), n=x=>miles(clean(x));
const date=x=>{let a=clean(x).match(/(\d{2})\/(\d{2})\/(\d{4})/);return a?a[3]+'-'+a[2]+'-'+a[1]:/^\d{4}-\d{2}-\d{2}$/.test(clean(x))?clean(x):null};
const unit=x=>({kg:'kg',quilo:'kg',g:'g',l:'L',litro:'L',ml:'mL',un:'un',unidade:'un',fardo:'fardo',caixa:'caixa',porcao:'porção'}[norm(x)]||'');
export function extrairRotina(tipo,parsed){
 let itens=[],meta={},avisos=[],lines=(parsed.lines||[]).map(clean).filter(Boolean).slice(0,300);
 for(const tab of parsed.tables||[]){
 let h=(tab.rows[0]||[]).map(norm),col=(...ks)=>h.findIndex(x=>ks.includes(x)),name=col('item','produto','alimento','descricao','nome'),qty=col('quantidade','qtd','qtde'),un=col('unidade','un'),valor=col('total','valor total','valor bruto'),pu=col('preco unitario','valor unitario','preco','preco venda'),des=col('desconto'),emb=col('unidades por embalagem','embalagem'),cat=col('categoria'),forn=col('fornecedor'),num=col('nota','numero','numero nota'),dt=col('data');
 for(const row of tab.rows.slice(1,101)){if(forn>=0&&row[forn])meta.fornecedor=clean(row[forn]);if(num>=0&&row[num])meta.numero=clean(row[num]);if(dt>=0&&row[dt])meta.data=date(row[dt]);if(name<0||!clean(row[name]))continue;
 if(tipo==='cardapio')itens.push({id:uuid(),nome:clean(row[name]),categoria:clean(row[cat]),preco_centavos:pu>=0?m(row[pu]):null});
 else itens.push({id:uuid(),nome:clean(row[name]),produto_id:'',quantidade_mil:qty>=0?n(row[qty]):null,unidade:un>=0?unit(row[un]):'',embalagem:emb>=0?Number(row[emb])||null:1,valor_bruto:valor>=0?m(row[valor]):null,preco_unitario:pu>=0?m(row[pu]):null,desconto:des>=0?m(row[des]):0});
 }}
 for(let l of lines){let a;
 if((a=l.match(/^\s*(?:fornecedor|mercado|estabelecimento)\s*:\s*(.+)/i)))meta.fornecedor=clean(a[1]);
 else if((a=l.match(/^\s*(?:nota|documento|n[uú]mero)(?:\s+(?:fiscal|n[uú]mero))?\s*:\s*(.+)/i)))meta.numero=clean(a[1]);
 else if((a=l.match(/^\s*data\s*:\s*(.+)/i)))meta.data=date(a[1]);
 else if((a=l.match(/^\s*(?:valor\s+)?total\s*:?\s*(?:R\$\s*)?(\d[\d.]*,\d{2})\s*$/i)))meta.total=m(a[1]);
 else if((a=l.match(/^\s*(?:pago|valor pago)\s*:?\s*(?:R\$\s*)?(\d[\d.]*,\d{2})\s*$/i)))meta.pago=m(a[1]);
 else if((a=l.match(/^\s*frete\s*:?\s*(?:R\$\s*)?(\d[\d.]*,\d{2})\s*$/i)))meta.frete=m(a[1]);
 else if((a=l.match(/^\s*desconto\s*:?\s*(?:R\$\s*)?(\d[\d.]*,\d{2})\s*$/i)))meta.desconto=m(a[1]);
 }
 if(!itens.length)for(let l of lines){
 if(/^(documento fict|nota|data|fornecedor|mercado|estabelecimento|total|pago|troco|frete|desconto|card[áa]pio|n[uú]mero|item\s*[|;])/i.test(l))continue;
 if(tipo==='cardapio'){let a=l.match(/^(.+?)\s+(?:R\$\s*)?(\d[\d.]*,\d{2})$/);if(a)itens.push({id:uuid(),nome:clean(a[1]),preco_centavos:m(a[2])});else if(/[A-Za-zÀ-ÿ]{3}/.test(l))itens.push({id:uuid(),nome:clean(l),preco_centavos:null})}
 else {let a=l.split(/[|;]/).map(clean);if(a.length>=5){itens.push({id:uuid(),nome:a[0],produto_id:'',quantidade_mil:n(a[1]),unidade:unit(a[2]),embalagem:a[6]?Number(a[6])||null:1,preco_unitario:m(a[3]),valor_bruto:m(a[4]),desconto:a[5]?m(a[5]):0});continue}
 let k=l.match(/^(.+?)\s+(\d+(?:[,.]\d{1,3})?)\s+(kg|g|l|ml|un|fardo|caixa)\s+(?:R\$\s*)?(\d[\d.]*,\d{2})\s+(?:R\$\s*)?(\d[\d.]*,\d{2})$/i);if(k)itens.push({id:uuid(),nome:clean(k[1]),produto_id:'',quantidade_mil:n(k[2]),unidade:unit(k[3]),embalagem:1,preco_unitario:m(k[4]),valor_bruto:m(k[5]),desconto:0})}
 }
 if(!itens.length)avisos.push('Nenhum item foi reconhecido com segurança. Digite manualmente olhando o original.');
 if(tipo==='compra'&&meta.total==null)avisos.push('Total impresso não reconhecido; preencha pelo original.');
 return {itens:itens.slice(0,100),meta,avisos,linhas:lines.join('\n').slice(0,3000)}
}
export async function lerRotina(file,tipo,signal){const doc=await lerDocumentoBruto(file,null,signal);return {...extrairRotina(tipo,doc.parsed),hash:doc.hash,tipoDoc:doc.tipo,confidence:doc.confidence}}
