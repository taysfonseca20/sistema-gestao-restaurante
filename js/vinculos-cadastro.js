// Vínculos por ID, sempre limitados ao cadastro da empresa atual.
// Campos antigos são preservados como espelhos para os módulos existentes.
export const chaveNormalizada=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const n=chaveNormalizada;
const lista=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
const codigos=(x,k)=>[x.codigo,x.codigoProprio,...(k==='equipamentos'?[x.codigoTerminal]:[])].map(n).filter(Boolean);
export const NOVO_CADASTRO='__novo_cadastro__';
export function resolver(d,k,valor,id){
 const itens=lista(d,k);
 if(id)return itens.find(x=>x.id===id)||null; // nunca redirecionar um ID ausente pelo nome
 if(!n(valor))return null;
 const exact=itens.find(x=>x.id===valor);if(exact)return exact;
 const matches=itens.filter(x=>codigos(x,k).includes(n(valor))||n(x.nome)===n(valor));
 return matches.length===1?matches[0]:null;
}
export function referencia(d,row,k,campo){
 return resolver(d,k,row?.[campo],row?.[campo+'Id']);
}
const refs={equipamentos:{operadora:'operadoras',ponto:'pontos'},condicoes:{equipamento:'equipamentos'}};
const partes=v=>String(v??'').split(/[,;\/]/).map(x=>x.trim()).filter(Boolean);
export function integrarCadastros(d){
 const out={...d};
 for(const [cat,campos] of Object.entries(refs)){
  out[cat]=lista(d,cat).map(original=>{
   const row={...original};
   for(const [campo,k] of Object.entries(campos)){
    const item=referencia(out,row,k,campo);
    if(item?.id){row[campo+'Id']=item.id;row[campo]=campo==='operadora'?item.nome:item.id;}
   }
   if(cat==='equipamentos'){
    const ids=new Set(Array.isArray(row.beneficioIds)?row.beneficioIds:[]);
    // Se já migrado, só os textos não vinculados precisam ser resolvidos.
    const semVinculo=Array.isArray(row.beneficiosPendentes)?row.beneficiosPendentes:partes(row.beneficios);
    const pendentes=[];
    for(const valor of semVinculo){const item=resolver(out,'beneficios',valor);if(item?.id)ids.add(item.id);else pendentes.push(valor);}
    if(ids.size||semVinculo.length||Array.isArray(row.beneficioIds)){
     row.beneficioIds=[...ids];row.beneficiosPendentes=[...new Set(pendentes)];
     // Não perder o nome anterior se uma referência deixou de estar disponível.
     const nomes=[...ids].map(id=>resolver(out,'beneficios',null,id)?.nome);
     if(nomes.every(Boolean))row.beneficios=[...nomes,...row.beneficiosPendentes].join(', ');
    }
   }
   if(cat==='condicoes'){
    const eq=referencia(out,row,'equipamentos','equipamento');
    const b=resolver(out,'beneficios',row.modalidade,row.beneficioId);
    if(b?.id&&(row.beneficioId===b.id||eq?.beneficioIds?.includes(b.id))){row.beneficioId=b.id;row.modalidade=b.nome;}
   }
   return row;
  });
 }
 return out;
}
const prefixos={pontos:'PT',produtos:'PD',operadoras:'OP',beneficios:'VL',equipamentos:'MQ',fornecedores:'FR'};
export function codigoAutomatico(d,k){
 const pref=prefixos[k];if(!pref)return '';
 const usados=new Set(lista(d,k).flatMap(x=>codigos(x,k)));
 let i=1;while(usados.has(n(pref+'-'+String(i).padStart(3,'0'))))i++;
 return pref+'-'+String(i).padStart(3,'0');
}
export function preencherCodigo(d,k,row){
 return prefixos[k]&&!String(row.codigo??'').trim()?{...row,codigo:codigoAutomatico(d,k)}:row;
}
function mesmaCondicao(a,b,parcial=false){
 return n(a.equipamentoId||a.equipamento)===n(b.equipamentoId||b.equipamento)&&n(a.modalidade)===n(b.modalidade)&&['parcelas','vigenciaInicio','vigenciaFim'].every(f=>parcial&&!b[f]||n(a[f])===n(b[f]));
}
export function verificarDuplicidade(d,k,row){
 return lista(d,k).some(x=>x.id!==row.id&&(
  (k==='condicoes'&&mesmaCondicao(x,row))||
  codigos(row,k).some(c=>codigos(x,k).includes(c))||
  (k!=='equipamentos'&&k!=='condicoes'&&n(x.nome)===n(row.nome)&&
    (k!=='produtos'||n(x.apresentacao)===n(row.apresentacao)))
 ));
}
// Importação: identificação inequívoca antes de atualizar uma linha existente.
export function registroCorrespondente(itens,k,v){
 const id=v.id&&itens.find(x=>x.id===v.id);if(id)return id;
 if(k==='condicoes'&&v.equipamento&&v.modalidade){const matches=itens.filter(x=>mesmaCondicao(x,v,true));if(matches.length>1)throw Error('Mais de uma condição contratual pode corresponder à taxa. Informe a vigência ou parcela.');return matches[0]||null;}
 const porCodigo=v.codigo?itens.filter(x=>codigos(x,k).includes(n(v.codigo))):[];
 const porNome=itens.filter(x=>n(v.nome)&&n(x.nome)===n(v.nome)&&(k!=='produtos'||n(x.apresentacao)===n(v.apresentacao)));
 if(porCodigo.length>1)throw Error('Código repetido na empresa. Revise o cadastro antes de importar.');
 if(porCodigo.length===1){
  if(porNome.length===1&&porNome[0].id!==porCodigo[0].id)throw Error('Nome e código indicam registros diferentes. Revise o arquivo.');
  return porCodigo[0];
 }
 if(k==='equipamentos'&&v.codigo&&porNome.some(x=>x.codigo&&n(x.codigo)!==n(v.codigo)))return null;
 if(porNome.length>1)throw Error('Há mais de um registro com esse nome. Informe o código na importação.');
 if(porNome.length===1&&v.codigo&&porNome[0].codigo&&!codigos(porNome[0],k).includes(n(v.codigo))&&k!=='equipamentos')throw Error('Nome já cadastrado com outro código. Revise o arquivo.');
 return porNome[0]||null;
}
export function selecionarReferencia(d,row,k,campo,valor){
 const item=resolver(d,k,null,valor);
 if(item){row[campo+'Id']=item.id;row[campo]=campo==='operadora'?item.nome:item.id;}
 else if(valor==='__pendente__'){/* mantém o vínculo desconhecido para revisão */}
 else {delete row[campo+'Id'];row[campo]='';}
}
export function selecionarBeneficios(d,row,ids,manterPendentes){
 const validos=[...new Set(ids)].filter(id=>resolver(d,'beneficios',null,id));
 const prev=Array.isArray(row.beneficioIds)?row.beneficioIds.filter(id=>!resolver(d,'beneficios',null,id)):[];
 row.beneficioIds=[...validos,...(manterPendentes?prev:[])];
 row.beneficiosPendentes=manterPendentes?(row.beneficiosPendentes||[]):[];
 const refs=row.beneficioIds.map(id=>resolver(d,'beneficios',null,id)?.nome).filter(Boolean);
 if(prev.length&&manterPendentes)refs.push(...partes(row.beneficios).filter(v=>!resolver(d,'beneficios',v)));
 row.beneficios=[...new Set([...refs,...row.beneficiosPendentes])].join(', ');
}
export function modalidadesMaquina(d,eq){
 if(!eq)return [];
 return [...new Set([...partes(eq.modalidades),...partes(eq.beneficios)])];
}
export function resumoVinculo(d,row){
 const eq=referencia(d,row,'equipamentos','equipamento');
 const op=referencia(d,eq||row,'operadoras','operadora');
 const pt=referencia(d,eq||row,'pontos','ponto');
 return [eq&&[eq.nome,eq.codigo].filter(Boolean).join(' — '),op?.nome||eq?.operadora||row.operadora,pt?.nome||eq?.ponto||row.ponto].filter(Boolean).join(' · ');
}

// Converte os campos recebidos num documento, sem misturar a referência
// antiga com um novo valor explicitamente informado.
export function normalizarLinhaImportada(d,k,v){
 const row={...v};
 if(!['empresa','identidade','preparacao'].includes(k))for(const key of Object.keys(row))if(row[key]===''||row[key]===undefined||row[key]===null)delete row[key];
 for(const [campo,cat] of Object.entries(refs[k]||{})){
  if(!Object.hasOwn(row,campo))continue;
  const item=referencia(d,row,cat,campo);
  row[campo+'Id']=item?.id||row[campo+'Id']||'';
  if(item)row[campo]=campo==='operadora'?item.nome:item.id;
 }
 if(k==='condicoes'&&Object.hasOwn(row,'modalidade')){const b=resolver(d,'beneficios',row.modalidade,row.beneficioId);const eq=referencia(d,row,'equipamentos','equipamento');if(b?.id&&(row.beneficioId===b.id||eq?.beneficioIds?.includes(b.id))){row.beneficioId=b.id;row.modalidade=b.nome;}else if(row.beneficioId)row.beneficioId='';}
 if(k==='equipamentos'&&Object.hasOwn(row,'beneficios')){
  const eq=integrarCadastros({...d,equipamentos:[row]}).equipamentos[0];
  row.beneficioIds=eq.beneficioIds||[];row.beneficiosPendentes=eq.beneficiosPendentes||[];
  if(eq.beneficios!==undefined)row.beneficios=eq.beneficios;
 }
 return row;
}

// Sugestão só quando há uma opção ativa inequívoca; nunca em edição.
export function sugerirReferencia(d,row,k,campo){
 const atual=referencia(d,row,k,campo);
 if(atual||row?.id||row?.[campo]||row?.[campo+'Id'])return atual;
 const ativos=lista(d,k).filter(x=>x.id&&x.status!=='inativo');
 return ativos.length===1?ativos[0]:null;
}
// Reaproveita o cadastro atual se o nome digitado já existir. Cria somente
// no rascunho local; o envio do formulário salva o conjunto em uma revisão.
export function cadastrarOuReutilizar(d,k,nome,extras={},gerarId=()=>crypto.randomUUID()){
 if(!['pontos','operadoras','beneficios','equipamentos'].includes(k))throw Error('Cadastro não permitido.');
 nome=String(nome??'').trim();
 if(nome.length>160||(!nome&&k!=='equipamentos'))throw Error('Informe o nome do cadastro que está faltando.');
 const registros=lista(d,k);
 if(k==='equipamentos'){
  if(!nome&&!extras.codigoTerminal)throw Error('Informe o nome ou o identificador da nova maquininha.');
  if(!resolver(d,'operadoras',null,extras.operadoraId)||!resolver(d,'pontos',null,extras.pontoId))throw Error('Informe a operadora e o ponto da nova maquininha.');
 }
 const code=String(extras.codigoTerminal??extras.codigoProprio??'').trim();
 const porCodigo=code?registros.filter(x=>codigos(x,k).includes(n(code))):[];
 const porNome=nome?registros.filter(x=>n(x.nome)===n(nome)&&(k!=='equipamentos'||(referencia(d,x,'pontos','ponto')?.id===extras.pontoId&&referencia(d,x,'operadoras','operadora')?.id===extras.operadoraId))):[];
 if(porCodigo.length>1||porNome.length>1||(porCodigo.length===1&&porNome.length===1&&porCodigo[0].id!==porNome[0].id))throw Error('Há cadastros semelhantes. Selecione o registro correto.');
 const existente=porCodigo[0]||porNome[0];
 if(existente){
  if(porCodigo.length&&nome&&n(existente.nome)!==n(nome))throw Error('Esse código já pertence a outro nome cadastrado. Confira e selecione o registro existente.');
  if(existente.status==='inativo')throw Error('Esse cadastro já existe e está inativo. Reative-o em Cadastros.');
  if(k==='equipamentos'&&(referencia(d,existente,'pontos','ponto')?.id!==extras.pontoId||referencia(d,existente,'operadoras','operadora')?.id!==extras.operadoraId))throw Error('Esse terminal já está vinculado a outro ponto ou operadora. Selecione o cadastro correto.');
  if(code&&!codigos(existente,k).includes(n(code)))throw Error('O cadastro já existe com outro identificador. Selecione-o ou corrija seu cadastro.');
  return existente;
 }
 const row=preencherCodigo(d,k,{...extras,id:gerarId(),nome,status:'confirmado'});
 if(!row.nome)row.nome='Maquininha '+row.codigo;
 if(verificarDuplicidade(d,k,row))throw Error('Já existe um cadastro com esse código ou nome.');
 (d[k]??=[]).push(row);
 return row;
}
export function cadastrarBeneficiosFaltantes(d,nomes){
 const values=String(nomes??'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
 if(values.length>20)throw Error('Informe até 20 benefícios de cada vez.');
 return [...new Set(values.map(nome=>cadastrarOuReutilizar(d,'beneficios',nome).id))];
}
