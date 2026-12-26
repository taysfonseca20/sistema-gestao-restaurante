import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js?v=20261226-2a';
import { sessaoAtual } from './auth.js?v=20261226-2a';
export const colecoes = ['pontos','produtos','operadoras','beneficios','equipamentos','fornecedores','contas','condicoes','setores','preparacao'];
export const vazio = () => ({versao:2,empresa:{},...Object.fromEntries(colecoes.map(k=>[k,[]]))});
export function normalizar(d) {
  const n=vazio();
  if (!d || typeof d !== 'object') return n;
  for(const k of colecoes) if(Array.isArray(d[k])) n[k]=d[k].filter(x=>x&&typeof x==='object');
  if(d.empresa && typeof d.empresa==='object' && !Array.isArray(d.empresa)) n.empresa=d.empresa;
  if(d.identidade && typeof d.identidade==='object') n.identidade=d.identidade;
  return n;
}
async function api(path, options={}) {
  const s=await sessaoAtual();
  if(!s) throw new Error('Entre novamente para continuar.');
  let r;
  try { r=await fetch(SUPABASE_URL+'/rest/v1/'+path,{...options,cache:'no-store',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json',...(options.headers||{})}}); }
  catch {throw new Error('Sem conexão. Nenhum dado foi salvo. Tente novamente.');}
  if(!r.ok) throw new Error(r.status===401||r.status===403?'Acesso não autorizado. Entre novamente e confira as permissões da sua conta.':'Não foi possível consultar ou salvar. Tente novamente.');
  return r.json();
}
export async function carregarCadastro(id) {
  const rows=await api('cadastros_empresa?select=dados,revisao&empresa_id=eq.'+encodeURIComponent(id));
  if(rows.length!==1) throw new Error('Cadastro não encontrado ou acesso não autorizado.');
  return {dados:normalizar(rows[0].dados),revisao:rows[0].revisao};
}
export async function salvarCadastro(id, dados, revisao) {
  const rows=await api('cadastros_empresa?empresa_id=eq.'+encodeURIComponent(id)+'&revisao=eq.'+encodeURIComponent(revisao),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({dados:normalizar(dados),revisao:Number(revisao)+1})});
  if(rows.length!==1) throw new Error('Outro aparelho alterou o cadastro ou você não tem permissão. Atualize antes de tentar novamente.');
  return {dados:normalizar(rows[0].dados),revisao:rows[0].revisao};
}

export async function carregarCatalogoOperacional(id) {
 const dados=await api('rpc/catalogo_operacional',{method:'POST',body:JSON.stringify({p_empresa:id})});
 return {dados:normalizar(dados),revisao:0};
}
