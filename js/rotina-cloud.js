import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js?v=20261226-2b';
import {sessaoAtual} from './auth.js?v=20261226-2b';
import {listarFechamentos,carregarFechamento} from './fechamento-cloud.js?v=20261226-2b';
const enc=encodeURIComponent;
async function req(path,opt={}){
 const s=await sessaoAtual();if(!s)throw Error('Entre novamente.');let r;
 try{r=await fetch(SUPABASE_URL+'/rest/v1/'+path,{...opt,credentials:'omit',cache:'no-store',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'}})}catch{throw Error('Sem conexão. Atualize antes de repetir a gravação.')}
 if(!r.ok){let x={};try{x=await r.json()}catch{};if(x.code==='40001')throw Error('Outro aparelho alterou o registro. Atualize antes de salvar.');if(x.code==='23505')throw Error('Registro, nota ou comprovante já cadastrado. Confira o existente.');if(x.code==='42501'||r.status===401||r.status===403)throw Error('Acesso não autorizado ou sessão encerrada.');if(['22023','23503','23514','22P02'].includes(x.code))throw Error('Dados inconsistentes. Confira os valores, vínculos, liberação e quantidades.');throw Error('Rotina indisponível. Nenhuma gravação confirmada.')}
 return r.json()
}
export async function listar(empresa,dia,ponto){const filtro=ponto&&ponto!=='*'?'&or=(ponto_id.eq.'+enc(ponto)+',ponto_id.eq.*)':'';const base='rotina_registros?select=id,ponto_id,data,tipo,status,revisao,dados,resumo,hash_doc,despesa_id&empresa_id=eq.'+enc(empresa);
 // Consultas limitadas e sob demanda. Não carrega anexos, não usa cache persistente.
 const de=new Date(dia+'T12:00:00Z');de.setUTCDate(de.getUTCDate()-30);const desde=de.toISOString().slice(0,10);
 const [recentes,precos]=await Promise.all([req(base+'&tipo=neq.preco&data=gte.'+desde+'&data=lte.'+enc(dia)+filtro+'&order=data.desc&limit=500'),req(base+'&tipo=eq.preco&data=lte.'+enc(dia)+filtro+'&order=data.desc&limit=500')]);return {registros:[...recentes,...precos],limite:recentes.length===500||precos.length===500}
}
export const salvar=(empresa,r,status,motivo='',integrar=false)=>req('rpc/salvar_rotina',{method:'POST',body:JSON.stringify({p_empresa:empresa,p_id:r.id,p_ponto:r.ponto_id,p_data:r.data,p_tipo:r.tipo,p_revisao:r.revisao,p_dados:r.dados,p_status:status,p_motivo:motivo,p_hash:r.hash_doc||null,p_despesa:r.despesa_id||null,p_integrar:integrar})});
export {listarFechamentos,carregarFechamento};
