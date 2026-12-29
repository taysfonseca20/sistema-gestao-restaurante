import {integrarCadastros,preencherCodigo,registroCorrespondente,normalizarLinhaImportada} from './vinculos-cadastro.js?v=20261226-2b';
// Importação local de arquivos estruturados. Nenhum documento é enviado a IA
// ou executado. Limites de recursos e formatos são intencionais.
import {reaisParaCentavos} from './money.js?v=20261226-2b';
import {corAceitavel} from './theme.js?v=20261226-2b';
const MAX=10*1024*1024, XMLMAX=6*1024*1024;
export const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const limpa=x=>String(x??'').trim().slice(0,1000);
const ausente=x=>!limpa(x)||/^(nao informado|pendente|n a|nenhum dado)$/i.test(norm(x));
const dinheiro=x=>ausente(x)?null:reaisParaCentavos(limpa(x));
const percentual=x=>{const s=limpa(x).replace('%','').replace(',','.');return !s||!/^\d+(\.\d+)?$/.test(s)?null:Number(s)};
function parseXml(str){if(/<!DOCTYPE|<!ENTITY/i.test(str))throw new Error('XML com conteúdo não permitido.');const x=new DOMParser().parseFromString(str,'application/xml');if(x.querySelector('parsererror'))throw new Error('Arquivo XML inválido.');return x;}
const tags=(el,n)=>Array.from(el.getElementsByTagNameNS('*',n));
const txt=el=>el?.textContent||'';
async function descompactar(data){
 const v=new DataView(data), bytes=new Uint8Array(data);let e=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break;}
 if(e<0)throw new Error('O documento compactado está inválido.');
 const count=v.getUint16(e+10,true), start=v.getUint32(e+16,true);
 if(count>1500||start>=e||v.getUint16(e+4,true)!==0||v.getUint16(e+6,true)!==0)throw new Error('Arquivo compactado excede os limites.');
 const files=new Map(); let p=start,total=0;
 for(let i=0;i<count;i++){
  if(p+46>e||v.getUint32(p,true)!==0x02014b50)throw new Error('Documento danificado.');
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),compressed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),ex=v.getUint16(p+30,true),cm=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
  if(p+46+nl+ex+cm>e)throw new Error('Documento danificado.');
  const name=new TextDecoder().decode(bytes.slice(p+46,p+46+nl));p+=46+nl+ex+cm;
  if(name.includes('..')||name.startsWith('/')||name.includes('\\')||/vbaProject|\.exe$|\.js$/i.test(name))throw new Error('Conteúdo ativo ou caminho inválido não permitido.');
  if(flags&1)throw new Error('Documento protegido por senha não é suportado.');
  if(files.has(name))throw new Error('Entradas duplicadas no arquivo.');
  if(!/\.(xml|rels)$/.test(name))continue;
  if(size>XMLMAX||(total+=size)>24*1024*1024)throw new Error('Documento grande demais para leitura segura.');
  if(offset+30>start||v.getUint32(offset,true)!==0x04034b50)throw new Error('Documento danificado.');
  const q=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);
  if(q+compressed>start)throw new Error('Documento danificado.');
  files.set(name,{method,size,bytes:bytes.subarray(q,q+compressed)});
 }
 return async name=>{
  const f=files.get(name);if(!f)return '';
  let out;
  if(f.method===0){out=f.bytes;if(out.length!==f.size)throw new Error('Tamanho inválido.');}
  else if(f.method===8){
    const reader=new Blob([f.bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks=[];let size=0;for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>f.size||size>XMLMAX){await reader.cancel();throw new Error('Limite de descompressão excedido.');}chunks.push(r.value);}
    if(size!==f.size)throw new Error('Tamanho inválido.');out=new Uint8Array(size);let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length;}
  }else throw new Error('Compressão não suportada.');
  return new TextDecoder().decode(out);
 };
}
function wordText(el){return tags(el,'t').map(txt).join('');}
async function docx(data){
 const get=await descompactar(data), raw=await get('word/document.xml');if(!raw)throw new Error('Word sem documento principal.');
 const body=tags(parseXml(raw),'body')[0];const tables=[],lines=[];
 for(const el of Array.from(body.children)){
  if(el.localName==='tbl')tables.push({label:'Tabela '+(tables.length+1),rows:tags(el,'tr').map(r=>Array.from(r.children).filter(c=>c.localName==='tc').map(c=>tags(c,'p').map(wordText).join(' ')))});
  else if(el.localName==='p')lines.push(wordText(el));
 }
 return {tables,lines};
}
async function xlsx(data){
 const get=await descompactar(data),raw=await get('xl/workbook.xml');if(!raw)throw new Error('Excel inválido.');
 const wb=parseXml(raw), ss=await get('xl/sharedStrings.xml'),shared=ss?tags(parseXml(ss),'si').map(n=>tags(n,'t').map(txt).join('')):[];
 const relRaw=await get('xl/_rels/workbook.xml.rels');if(!relRaw)throw new Error('Excel sem vínculos das abas.');
 const rels=new Map(tags(parseXml(relRaw),'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const tables=[];const sheets=tags(wb,'sheet');
 for(let i=0;i<sheets.length;i++){
  const name=sheets[i].getAttribute('name')||'Aba '+(i+1);const target=rels.get(sheets[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'));
  const path=target?.startsWith('/')?target.slice(1):'xl/'+(target||'');if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(path))throw new Error('Vínculo de aba inválido.');const rawSheet=await get(path);if(!rawSheet)throw new Error('Aba não reconhecida: '+name);
  const rows=tags(parseXml(rawSheet),'row').slice(0,5001).map(r=>{
   const row=[];for(const c of tags(r,'c')){
    const ref=c.getAttribute('r')||'';let col=0;for(const ch of ref.match(/^[A-Z]+/)?.[0]||'A')col=col*26+ch.charCodeAt(0)-64;if(col>100)continue;
    const type=c.getAttribute('t'),val=txt(tags(c,'v')[0]);let value=type==='s'?shared[Number(val)]||'':type==='inlineStr'?tags(c,'t').map(txt).join(''):val;
    if(tags(c,'f').length&&!val)value='';row[col-1]=value;
   }return Array.from(row,x=>x||'');
  });
  if(rows.length>5000)throw new Error('Aba com mais de 5.000 linhas. Divida o arquivo.');
  tables.push({label:name,rows});
 }return {tables,lines:[]};
}
function csv(text){
 const sep=(text.split(/\r?\n/)[0].match(/;/g)||[]).length>(text.split(/\r?\n/)[0].match(/,/g)||[]).length?';':',';
 const rows=[];let row=[],field='',quote=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quote&&text[i+1]==='"'){field+='"';i++;}else quote=!quote;}else if(!quote&&(ch===sep||ch==='\n')){row.push(field.trim());field='';if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[];}}else if(ch!=='\r')field+=ch;}
 if(quote)throw new Error('Aspas não fechadas no CSV.');row.push(field.trim());if(row.some(Boolean))rows.push(row);return rows;
}
async function pdf(data){
 const lib=await import('../vendor/pdfjs/pdf.min.mjs');
 lib.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
 const task=lib.getDocument({data:new Uint8Array(data),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,enableXfa:false,stopAtErrors:true});
 try {
 const doc=await task.promise;if(doc.numPages>50)throw new Error('PDF com mais de 50 páginas. Divida o arquivo.');
 let lines=[],tables=[];
 for(let page=1;page<=doc.numPages;page++){
  const p=await doc.getPage(page),content=await p.getTextContent(),rows=[];
  for(const item of content.items){if(!item.str?.trim())continue;const y=item.transform[5],x=item.transform[4];let row=rows.find(r=>Math.abs(r.y-y)<2);if(!row){row={y,c:[]};rows.push(row);}row.c.push({x,t:item.str});}
  rows.sort((a,b)=>b.y-a.y);
  const matrix=rows.map(r=>r.c.sort((a,b)=>a.x-b.x).map(c=>c.t.trim()).filter(Boolean));
  lines.push(...matrix.map(r=>r.join(' ')));
  const header=matrix.findIndex(r=>r.length>=3&&r.some(x=>norm(x)==='equipamento')&&r.some(x=>norm(x)==='taxa'));
  if(header>=0){const output=[matrix[header]];for(const r of matrix.slice(header+1)){if(r.length!==matrix[header].length)break;output.push(r);}tables.push({label:'Página '+page,rows:output});}
 }
 if(!lines.length)throw new Error('PDF digitalizado. A leitura por fotografia/OCR ainda não está disponível.');
 return {tables,lines};
 }finally{await task.destroy();}
}
const EMPRESA={
 'razao social':'razaoSocial','nome fantasia':'nomeFantasia','cnpj':'cnpj','data de abertura':'aberturaCnpj','abertura':'aberturaCnpj','regime tributario':'regime','regime':'regime','segmento':'segmento','responsavel':'responsaveis','responsaveis':'responsaveis','endereco':'endereco','cidade':'cidade','estado':'estado','cep':'cep','funcionamento':'funcionamento','dias e horarios de funcionamento':'funcionamento','capacidade produtiva':'capacidade','modelo de comercializacao':'modeloComercial','comercializacao':'modeloComercial','e mail':'email','telefone':'telefone'
};
function item(colecao, dados, origem){return {colecao,dados:{...dados,origem,status:dados.status||'pendente'},origem};}
export function interpretar(tables,lines,origem){
 const result=[],warnings=[];const add=(k,d,o)=>result.push(item(k,d,o));const empresa=(key,value,o)=>{const campo=EMPRESA[norm(key)];if(campo)add('empresa',{campo,valor:ausente(value)?'':limpa(value),status:ausente(value)?'nao_informado':norm(value).includes('estimativa')?'estimado':'pendente'},o);};
 for(const t of tables){
  const nonempty=t.rows.filter(r=>r.some(x=>limpa(x)));if(nonempty.length<2)continue;
  const h=nonempty[0].map(norm);const has=x=>h.includes(x);const find=(r,keys)=>{let i=h.findIndex(x=>keys.some(k=>x===k||x.startsWith(k+' ')));return i<0?'':limpa(r[i]);};
  const get=(r,...ks)=>find(r,ks);let recognized=true;
  for(let row=1;row<nonempty.length;row++){
   const r=nonempty[row],o={...origem,local:t.label+' · linha '+(row+1)},codigo=get(r,'codigo','id');
   if(has('campo')&&(has('informacao')||has('valor'))){empresa(r[0],r[1],o);continue;}
   const produto=get(r,'produto'),op=get(r,'operadora'),ben=get(r,'beneficio'),ponto=get(r,'ponto de venda','ponto'),nome=get(r,'nome');
   if(has('equipamento')&&has('modalidade')&&has('taxa')){add('condicoes',{nome:get(r,'equipamento')+' · '+get(r,'modalidade'),equipamento:get(r,'equipamento'),modalidade:get(r,'modalidade'),taxa:percentual(get(r,'taxa')),prazo:get(r,'prazo')},o);}
   else if(has('data')&&has('modalidade')&&h.some(x=>x.startsWith('valor'))){add('preparacao',{codigo,nome:'Venda '+codigo,data:get(r,'data'),ponto,modalidade:get(r,'modalidade'),valorCentavos:dinheiro(get(r,'valor'))},o);}
   else if(op&&ponto&&has('modalidades')){add('equipamentos',{codigo,nome:codigo||op,operadora:op,ponto,modalidades:get(r,'modalidades'),beneficios:get(r,'beneficios')},o);}
   else if(produto){const d={codigo,nome:produto,categoria:get(r,'categoria'),apresentacao:get(r,'apresentacao','tamanho','volume')}; const pre=get(r,'preco','preco de venda'),cu=get(r,'custo','custo unitario');if(pre)d.precoCentavos=dinheiro(pre);if(cu)d.custoCentavos=dinheiro(cu);add('produtos',d,o);}
   else if(get(r,'fornecedor')||nome&&has('categoria')&&has('pagamento')){add('fornecedores',{codigo,nome:get(r,'fornecedor')||nome,categoria:get(r,'categoria'),pagamento:get(r,'pagamento')},o);}
   else if(op){add('operadoras',{codigo,nome:op},o);}
   else if(ben){add('beneficios',{codigo,nome:ben},o);}
   else if(nome&&has('tipo')&&h.some(x=>x.startsWith('saldo'))){add('contas',{nome,tipo:get(r,'tipo'),saldoCentavos:dinheiro(get(r,'saldo inicial','saldo'))},o);}
   else if(ponto||nome&&norm(t.label).includes('pontos')){add('pontos',{codigo,nome:ponto||nome},o);}
   else if(nome&&has('tipo')){add('setores',{nome,tipo:get(r,'tipo')},o);}
   else recognized=false;
  }
  if(!recognized)warnings.push(t.label+': algumas linhas não foram reconhecidas.');
 }
 for(const line of lines){
  const o={...origem,local:'Texto'};const m=line.match(/^([^:]{2,45}):\s*(.+)$/);if(m)empresa(m[1],m[2],o);
  const prod=line.match(/Produção:\s*([^(.]+)\s*\(/i);if(prod)add('setores',{nome:limpa(prod[1]),tipo:'Produção'},o);
  const adm=line.match(/Administração:\s*([^.;]+)/i);if(adm)add('setores',{nome:'Administração',tipo:limpa(adm[1])},o);
  if(/paleta institucional/i.test(line)){const colors=line.match(/#[\da-f]{6}/gi);if(colors?.length)add('identidade',{paleta:colors,corInstitucional:colors.find(corAceitavel)||'#46583d'},o);}
 }
 return {items:result,warnings};
}
export async function lerEstrutura(file){
 if(file.size>MAX||!file.size)throw new Error('Envie arquivos de até 10 MB, não vazios.');
 const ext=file.name.split('.').pop().toLowerCase(),data=await file.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
 const origem={arquivo:file.name.slice(0,200),sha256:hash};let parsed;
 if(ext==='docx')parsed=await docx(data);
 else if(ext==='xlsx')parsed=await xlsx(data);
 else if(ext==='pdf'){if(new TextDecoder().decode(new Uint8Array(data,0,Math.min(5,data.byteLength)))!=='%PDF-')throw new Error('PDF inválido.');parsed=await pdf(data);}
 else if(ext==='csv')parsed={tables:[{label:file.name,rows:csv(new TextDecoder().decode(data))}],lines:[]};
 else if(ext==='txt')parsed={tables:[],lines:new TextDecoder().decode(data).split(/\r?\n/)};
 else throw new Error('Formato não suportado. Use DOCX, XLSX, PDF textual, CSV ou TXT.');
 return {...parsed,origem};
}
export async function lerArquivo(file){const p=await lerEstrutura(file);return interpretar(p.tables,p.lines,p.origem);}
export async function lerLogo(file){
 if(file.size>250000)throw new Error('Use uma logomarca PNG ou JPEG de até 250 KB nesta versão.');
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10',jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)throw new Error('Use uma imagem PNG ou JPEG verdadeira.');
 const blob=new Blob([bytes],{type:png?'image/png':'image/jpeg'});const bitmap=await createImageBitmap(blob);
 try{
 if(bitmap.width*bitmap.height>12000000)throw new Error('Imagem muito grande.');
 const cv=document.createElement('canvas');cv.width=cv.height=80;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,80,80);
 const pix=ctx.getImageData(0,0,80,80).data,clusters=new Map();
 for(let i=0;i<pix.length;i+=4){const r=pix[i],g=pix[i+1],b=pix[i+2],a=pix[i+3];if(a<150||Math.max(r,g,b)-Math.min(r,g,b)<18||Math.min(r,g,b)>225)continue;const key=[r,g,b].map(x=>Math.floor(x/32)).join(':');const v=clusters.get(key)||[0,0,0,0];v[0]+=r;v[1]+=g;v[2]+=b;v[3]++;clusters.set(key,v);}
 const paleta=[...clusters.values()].sort((a,b)=>b[3]-a[3]).slice(0,5).map(v=>'#'+v.slice(0,3).map(x=>Math.round(x/v[3]).toString(16).padStart(2,'0')).join(''));
 const cor=paleta.find(corAceitavel)||'#46583d';
 const logo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
 return {logo,paleta,corInstitucional:cor};
 }finally{bitmap.close();}
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const idKey=(k,x)=>k==='empresa'?x.campo:k==='identidade'?'visual':norm(x.codigo||x.nome)+(k==='produtos'&&!x.codigo?'|'+norm(x.apresentacao):'');
export function reconciliar(dados,items){
 dados=integrarCadastros(dados);const changes=[], seen=new Map();
 for(const x of items){
  const k=x.colecao,v=normalizarLinhaImportada(dados,k,x.dados),key=idKey(k,v);if(!key)continue;
  const old=k==='empresa'?dados.empresa[v.campo]:k==='identidade'?dados.identidade:registroCorrespondente(dados[k]||[],k,v);
  const id=k+':'+(old?.id||key);const previous=seen.get(id);
  const base=previous?.dados||old||{};if(k==='condicoes'&&base.nome)v.nome=base.nome;if(k==='empresa'&&v.status==='nao_informado'&&base.valor)continue;const next={...base,...v,...((!v.codigo||(base.codigoProprio&&norm(base.codigoProprio)===norm(v.codigo))||(k==='equipamentos'&&base.codigoTerminal&&norm(base.codigoTerminal)===norm(v.codigo)))&&base.codigo?{codigo:base.codigo}:{})};
  const fields=Object.keys(v).filter(n=>!['origem','status','codigo','campo','nome'].includes(n));if(k==='empresa')fields.push('valor');if(k!=='empresa'&&k!=='identidade')fields.push('nome');
  const differs=fields.some(f=>v[f]!==undefined&&!same(base[f],v[f]));
  if(previous){if(k==='identidade'){previous.dados={...base,...v,...(base.paleta?.length?{paleta:base.paleta,corInstitucional:base.corInstitucional}:{})};previous.origem=x.origem;continue;}if(differs){previous.dados=next;previous.conflito=true;previous.novoConflito=!old;previous.anterior=base;previous.origem=x.origem;}continue;}
  if(old&&!differs)continue;
  const change={...x,dados:next,anterior:old||null,conflito:!!old&&differs};
  seen.set(id,change);changes.push(change);
 }
 return changes;
}
export function aplicarImportacao(original,changes){
 const d=integrarCadastros(structuredClone(original));
 for(const x of changes){
  const k=x.colecao,v=normalizarLinhaImportada(d,k,x.dados);const status=v.status==='nao_informado'||v.status==='estimado'?v.status:'confirmado';
  if(k==='empresa'){d.empresa[v.campo]={valor:v.valor,status,origem:v.origem};continue;}
  if(k==='identidade'){d.identidade={...d.identidade,...v};continue;}
  const lista=d[k]||[];const found=registroCorrespondente(lista,k,v);const i=found?lista.indexOf(found):-1;
  if(i>=0){const old=lista[i];if(k==='condicoes'){if(old.nome)v.nome=old.nome;if(v.modalidade&&norm(v.modalidade)!==norm(old.modalidade)&&!v.beneficioId)v.beneficioId='';}const history=old.precoCentavos!==undefined&&v.precoCentavos!==undefined&&old.precoCentavos!==v.precoCentavos?[...(old.historicoPrecos||[]),{precoCentavos:old.precoCentavos,alteradoEm:new Date().toISOString()}]:old.historicoPrecos;lista[i]={...old,...v,...((!v.codigo||(old.codigoProprio&&norm(old.codigoProprio)===norm(v.codigo))||(k==='equipamentos'&&old.codigoTerminal&&norm(old.codigoTerminal)===norm(v.codigo)))&&old.codigo?{codigo:old.codigo}:{}),id:old.id,status,...(history?{historicoPrecos:history}:{})};}
  else lista.push(preencherCodigo(d,k,{...v,id:crypto.randomUUID(),status}));
  d[k]=lista;
 }
 return integrarCadastros(d);
}
