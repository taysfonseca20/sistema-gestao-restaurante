import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js?v=20261226-2a';
import {sessaoAtual} from './auth.js?v=20261226-2a';
async function api(path,opt={}){
 const s=await sessaoAtual();if(!s)throw Error('Entre novamente.');
 let r;try{r=await fetch(SUPABASE_URL+'/rest/v1/'+path,{...opt,cache:'no-store',credentials:'omit',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json',...(opt.headers||{})}})}catch{throw Error('Sem conexão. Não foi possível confirmar a gravação. Atualize antes de repetir.')}
 if(!r.ok){let d={};try{d=await r.json()}catch{}if(d.code==='40001'||d.code==='23505')throw Error('Registro alterado em outro aparelho ou comprovante já utilizado. Atualize e confira antes de salvar.');if(d.code==='42501'||r.status===401||r.status===403)throw Error('Acesso não autorizado. Confira o vínculo e a sessão.');if(d.code==='22023')throw Error('O banco recusou dados inconsistentes. Revise ponto, taxas, comprovantes e valores.');throw Error('Fechamento indisponível. A migração pode ainda não estar publicada. Nenhum dado foi confirmado.')}
 return r.json()
}
const enc=encodeURIComponent;
export const listarFechamentos=(empresa,de,ate=de)=>api('fechamentos?select=id,ponto_id,data,status,revisao,resumo,atualizado_em&empresa_id=eq.'+enc(empresa)+'&data=gte.'+enc(de)+'&data=lte.'+enc(ate)+'&order=data.desc,ponto_id&limit=1000');
export async function carregarFechamento(empresa,ponto,data){const a=await api('fechamentos?select=*,vendas:fechamento_vendas(*),despesas:fechamento_despesas(*),produtos:fechamento_produtos(*),documentos:fechamento_documentos(*)&empresa_id=eq.'+enc(empresa)+'&ponto_id=eq.'+enc(ponto)+'&data=eq.'+enc(data));return a[0]||null}
export const salvarFechamento=(empresa,f,acao='salvar',motivo='')=>api('rpc/salvar_fechamento',{method:'POST',body:JSON.stringify({p_empresa:empresa,p_ponto:f.ponto_id,p_data:f.data,p_revisao:f.revisao,p_dados:f,p_acao:acao,p_motivo:motivo})});
