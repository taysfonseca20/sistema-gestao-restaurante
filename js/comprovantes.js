import {lerEstrutura} from './importar.js?v=20261226-2b';
import {centavos,norm,modulo} from './fechamento.js?v=20261226-2b';
const max=10*1024*1024, limit=12_000_000;
const fmt=x=>String(x??'').trim().slice(0,200);
const iso=x=>{let m=String(x).match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);return m?m[3]+'-'+m[2]+'-'+m[1]:/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null};
const money=x=>centavos(fmt(x));
export function extrairCandidatos({tables=[],lines=[],confidence=null}){
 const out=[];let lineId=0;
 for(const t of tables){
  const h=t.rows[0]?.map(norm)||[];const col=(keys)=>h.findIndex(x=>keys.some(k=>x===k||x.startsWith(k+' ')));
  const p=col(['ponto','ponto de venda']),eq=col(['equipamento','maquininha','terminal']),mod=col(['modalidade','meio']),valor=col(['bruto','valor bruto','valor','total']),taxa=col(['taxa']),description=col(['descricao','fornecedor','despesa']),pay=col(['situacao','status']),dt=col(['data']),ref=col(['codigo','id']);
  if(mod>=0&&valor>=0&&description<0){for(const r of t.rows.slice(1)){if(!fmt(r[mod]))continue;out.push({key:'t'+(++lineId),kind:'venda',ponto:fmt(r[p]),equipamento:fmt(r[eq]),modalidade:fmt(r[mod]),valor:money(r[valor]),taxaPct:taxa>=0?fmt(r[taxa]):'',data:iso(r[dt]||''),referencia:fmt(r[ref]),confianca:confidence,origem:t.label});}}
  else if(description>=0&&valor>=0&&mod>=0){for(const r of t.rows.slice(1)){if(!fmt(r[description]))continue;out.push({key:'t'+(++lineId),kind:'despesa',ponto:fmt(r[p]),descricao:fmt(r[description]),modalidade:fmt(r[mod]),valor:money(r[valor]),situacao:fmt(r[pay]),data:iso(r[dt]||''),referencia:fmt(r[ref]),confianca:confidence,origem:t.label});}}
 }
 if(out.length)return out;
 const text=lines.join('\n');
 let point='',equipment='',date=null,reference='';
 const amounts=/\b(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\b/g;
 const isExpense=/\b(nota|recibo|fornecedor|despesa)\b/i.test(text)&&!/relat[oó]rio de vendas|resumo de vendas/i.test(text);
 for(const [idx,line] of lines.entries()){
  let m=line.match(/^\s*(?:ponto|unidade)\s*:\s*(.+)/i);if(m){point=fmt(m[1]);equipment='';continue}
  m=line.match(/^\s*(?:terminal|maquininha|equipamento)\s*:\s*(.+)/i);if(m){equipment=fmt(m[1]);continue}
  m=line.match(/^\s*data\s*:\s*(.+)/i);if(m){date=iso(m[1]);continue}
  m=line.match(/^\s*(?:documento|n[úu]mero|controle|refer[eê]ncia)\s*:\s*(.+)/i);if(m){reference=fmt(m[1]);continue}
  const s=norm(line);if(!s||/^total|^subtotal|taxa|liquido|recebido|desconto|troco|vencimento/.test(s))continue;
  let mod=s.match(/^(credito|debito|pix|dinheiro|vale card|valecard|vale shopping|ticket vr|ticket va|vale alimentacao|vale refeicao|alelo(?: refeicao| alimentacao)?|beneficio)\b/);
  if(!mod||isExpense)continue;
  const values=[...line.matchAll(amounts)];out.push({key:'l'+(idx+1),kind:'venda',ponto:fmt(point),equipamento:fmt(equipment),modalidade:fmt(mod[0]),valor:values.length===1?money(values[0][1]):null,data:date,referencia:fmt(reference),confianca:confidence,origem:fmt(line)});
 }
 if(isExpense&&!out.length){const totals=lines.filter(l=>/^\s*(?:valor\s+)?total\b/i.test(l)).flatMap(l=>[...l.matchAll(amounts)].map(m=>money(m[1])));out.push({key:'l1',kind:'despesa',ponto:fmt(point),descricao:fmt(text.match(/(?:fornecedor|descri[cç][aã]o)\s*:\s*([^\n]+)/i)?.[1]||''),valor:totals.length===1?totals[0]:null,data:date,referencia:fmt(reference),confianca:confidence,origem:'Total impresso'});}
 const totals=lines.filter(l=>/^\s*(?:valor\s+)?total\b/i.test(l)).flatMap(l=>[...l.matchAll(amounts)].map(m=>money(m[1])));
 if(out.length&&totals.length===1&&new Set(out.map(x=>x.ponto)).size===1&&new Set(out.map(x=>x.equipamento)).size===1){const known=out.every(x=>Number.isSafeInteger(x.valor));const sum=known?out.reduce((n,x)=>n+x.valor,0):null;for(const o of out){o.totalImpresso=totals[0];o.totalDivergente=known&&sum!==totals[0];}}
 if(!out.length)out.push({key:'manual',kind:'venda',ponto:fmt(point),equipamento:fmt(equipment),modalidade:'',valor:null,data:date,referencia:fmt(reference),confianca:confidence,origem:'Nenhum valor reconhecido. Preencha manualmente.'});
 return out;
}
async function ocr(blob,onProgress,signal){
 if(signal?.aborted)throw Error('Leitura cancelada.');
 const {default: Tesseract}=await import('../vendor/ocr/tesseract.esm.min.js');
 const {createWorker}=Tesseract;
 const base=new URL('../vendor/ocr/',import.meta.url).href;
 let w,expired=false,timer,abort;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;w?.terminate();reject(Error('Tempo limite de leitura; preencha manualmente.'))},60000);abort=()=>{expired=true;w?.terminate();reject(Error('Leitura cancelada.'))};signal?.addEventListener('abort',abort,{once:true})});
 const work=(async()=>{w=await createWorker('por',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.js',langPath:base.slice(0,-1),workerBlobURL:false,cacheMethod:'none',gzip:true,logger:m=>onProgress?.(m.progress)});if(expired){await w.terminate();throw Error('Leitura encerrada.')}const r=await w.recognize(blob);return {lines:String(r.data.text||'').slice(0,100000).split(/\r?\n/),confidence:r.data.confidence}})();
 try{return await Promise.race([work,timeout])}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);if(w)await w.terminate().catch(()=>{});}
}
async function image(file,bytes,progress,signal){const png=bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10',jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;if(!png&&!jpg||file.type&&!['image/png','image/jpeg','application/octet-stream'].includes(file.type))throw Error('Imagem inválida; envie JPG ou PNG.');
 const bitmap=await createImageBitmap(new Blob([bytes],{type:png?'image/png':'image/jpeg'}));try{if(bitmap.width*bitmap.height>limit)throw Error('Imagem excede 12 megapixels.');const scale=Math.min(1,2100/Math.max(bitmap.width,bitmap.height)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(bitmap.width*scale));cv.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(bitmap,0,0,cv.width,cv.height);try{return await ocr(await new Promise(resolve=>cv.toBlob(resolve,'image/png')),progress,signal)}catch(e){if(signal?.aborted)throw e;return {lines:[],confidence:0}}}finally{bitmap.close()}}
async function pdf(bytes,progress,signal){
 const lib=await import('../vendor/pdfjs/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
 const task=lib.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,enableXfa:false,stopAtErrors:true,maxImageSize:limit});let lines=[],confidence=null;try{const doc=await task.promise;if(doc.numPages>10)throw Error('Envie PDF de até 10 páginas.');
 for(let i=1;i<=doc.numPages;i++){if(signal?.aborted)throw Error('Leitura cancelada.');let p=await doc.getPage(i),content=await p.getTextContent(),rows=[];for(const t of content.items){if(!t.str?.trim())continue;let y=t.transform[5],r=rows.find(s=>Math.abs(s.y-y)<2);if(!r){r={y,items:[]};rows.push(r)}r.items.push(t)}let extracted=rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(m=>m.str).join(' '));
 if(extracted.join('').trim().length>=15)lines.push(...extracted);else{const v=p.getViewport({scale:1}),vp=p.getViewport({scale:Math.min(2,2000/Math.max(v.width,v.height))}),cv=document.createElement('canvas');cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);await p.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;let rec=await ocr(await new Promise(resolve=>cv.toBlob(resolve,'image/png')),progress,signal);lines.push(...rec.lines);confidence=confidence===null?rec.confidence:Math.min(confidence,rec.confidence)}p.cleanup();
 }return {lines,confidence}}finally{await task.destroy()}}
export async function lerDocumentoBruto(file,progress,signal){
 if(!file.size||file.size>max)throw Error('Arquivo vazio ou acima de 10 MB.');
 const ext=file.name.split('.').pop().toLowerCase();const bytes=new Uint8Array(await file.arrayBuffer());const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');let parsed,kind;
 if(['png','jpg','jpeg'].includes(ext)){kind='imagem';parsed=await image(file,bytes,progress,signal)}
 else if(ext==='pdf'){kind='pdf';if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('PDF inválido.');parsed=await pdf(bytes,progress,signal)}
 else if(['docx','xlsx','csv','txt'].includes(ext)){kind=ext;parsed=await lerEstrutura(file)}
 else throw Error('Use JPG, PNG, PDF, DOCX, XLSX, CSV ou TXT.');
 return {hash,tipo:kind,parsed,confidence:parsed.confidence??null}
}

export async function lerComprovante(file,progress,signal){const r=await lerDocumentoBruto(file,progress,signal);return {hash:r.hash,tipo:r.tipo,referencia:'',candidatos:extrairCandidatos(r.parsed),confidence:r.confidence}}
