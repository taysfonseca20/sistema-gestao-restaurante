// Autenticação por e-mail e senha usando a API de Auth do Supabase (chamadas REST diretas, sem biblioteca externa).
// Somente a chave PÚBLICA (publishable) fica no frontend. Nunca colocar chave secreta aqui.
// Nunca registrar senhas, tokens ou códigos em console/log.

import { SUPABASE_URL as URL_PROJETO, SUPABASE_PUBLISHABLE_KEY as CHAVE_PUBLICA, configurado } from './config.js?v=20261226-2a';
const CHAVE_SESSAO = 'gestao-restaurante:sessao';
const MARGEM_RENOVACAO_MS = 60_000;

async function chamar(caminho, { metodo = 'POST', corpo, token } = {}) {
  if (!configurado()) return { ok: false, status: 0 };
  let resposta;
  try {
    resposta = await fetch(URL_PROJETO + caminho, {
      method: metodo, cache: 'no-store',
      headers: {
        apikey: CHAVE_PUBLICA,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    return { ok: false, status: 0 };
  }
  let dados = null;
  try { dados = await resposta.json(); } catch { /* resposta sem corpo */ }
  return { ok: resposta.ok, status: resposta.status, dados };
}

export function validarSenha(senha) {
  if (senha.length < 12) return 'A senha precisa ter pelo menos 12 caracteres.';
  if (senha.length > 128) return 'A senha pode ter até 128 caracteres.';
  return null;
}

function gravarSessao(dados) {
  const sessao = {
    access_token: dados.access_token,
    refresh_token: dados.refresh_token,
    expires_at: Date.now() + (dados.expires_in || 3600) * 1000,
    email: dados.user?.email || lerSessao()?.email || '',
    nome: dados.user?.user_metadata?.nome || lerSessao()?.nome || '',
    user_id: dados.user?.id || lerSessao()?.user_id || '',
  };
  try { sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao)); } catch { /* armazenamento indisponível */ }
  return sessao;
}

function limparSessao() {
  try { sessionStorage.removeItem(CHAVE_SESSAO); } catch { /* ignorar */ }
}

function lerSessao() {
  try {
    const raw = sessionStorage.getItem(CHAVE_SESSAO);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Retorna a sessão válida ou null. Renova o token quando estiver perto de expirar.
export async function sessaoAtual() {
  const s = lerSessao();
  if (!s) return null;
  if (s.expires_at - MARGEM_RENOVACAO_MS > Date.now()) return s;
  const r = await chamar('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: s.refresh_token } });
  if (!r.ok || !r.dados) {
    limparSessao();
    return null;
  }
  return gravarSessao(r.dados);
}

export { configurado };

export function mensagemErro(status) {
  if (status === 0) return 'Sem conexão com o servidor. Tente novamente.';
  if (status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  return null;
}

// Mensagens genéricas para não revelar se a conta existe.
export async function cadastrar(email, senha, nome = '') {
  const erroSenha = validarSenha(senha);
  if (erroSenha) return { ok: false, mensagem: erroSenha };
  const r = await chamar('/auth/v1/signup', { corpo: { email, password: senha, data: {nome: String(nome).trim().slice(0,120)} } });
  if (r.status === 429 || r.status === 0) return { ok: false, mensagem: mensagemErro(r.status) };
  if (!r.ok) return { ok: false, mensagem: 'Não foi possível criar a conta. Verifique os dados e tente de novo.' };
  return { ok: true, mensagem: 'Se o e-mail for válido, enviamos um link de verificação. Confirme o e-mail antes de entrar.' };
}

export async function entrar(email, senha) {
  const r = await chamar('/auth/v1/token?grant_type=password', { corpo: { email, password: senha } });
  if (r.status === 429 || r.status === 0) return { ok: false, mensagem: mensagemErro(r.status) };
  if (!r.ok || !r.dados) return { ok: false, mensagem: 'E-mail ou senha incorretos, ou e-mail ainda não verificado.' };
  return { ok: true, sessao: gravarSessao(r.dados) };
}

export async function recuperarSenha(email) {
  await chamar('/auth/v1/recover', { corpo: { email } });
  // Resposta igual para qualquer e-mail, existindo ou não.
  return 'Se o e-mail estiver cadastrado, enviaremos instruções para redefinir a senha.';
}

// Chamado quando o usuário chega pelo link de recuperação (tokens no fragmento da URL).
export async function definirNovaSenha(tokenRecuperacao, novaSenha) {
  const erro = validarSenha(novaSenha);
  if (erro) return { ok: false, mensagem: erro };
  let resposta;
  try {
    resposta = await fetch(URL_PROJETO + '/auth/v1/user', {
      method: 'PUT',
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRecuperacao}` },
      body: JSON.stringify({ password: novaSenha }),
    });
  } catch {
    return { ok: false, mensagem: 'Sem conexão com o servidor. Tente novamente.' };
  }
  if (!resposta.ok) return { ok: false, mensagem: 'Não foi possível alterar a senha. Solicite um novo link.' };
  return { ok: true };
}

export async function sair() {
  const s = lerSessao();
  if (s) await chamar('/auth/v1/logout?scope=local', { token: s.access_token }).catch(() => {});
  limparSessao();
}

// Lê tokens de retorno do e-mail (verificação ou recuperação) e limpa o fragmento da URL.
export function lerRetornoEmail() {
  const h = location.hash;
  if (!h.includes('access_token=') && !h.includes('type=')) return null;
  const p = new URLSearchParams(h.replace(/^#/, ''));
  const retorno = { tipo: p.get('type') || '', accessToken: p.get('access_token') || '', erro: p.get('error_description') || '' };
  history.replaceState(null, '', location.pathname + location.search + (retorno.tipo === 'recovery' ? '#/nova-senha' : '#/entrar'));
  return retorno;
}

// Empresas do usuário logado. Usa as funções criadas na migração 0001 (criar_empresa, minhas_empresas).
// Retorna { ok, id?, erro? }. Nunca envia dados de outra empresa: o banco filtra pelo usuário logado.
export async function criarEmpresa(nome) {
  const limpo = String(nome ?? '').trim();
  if (limpo.length < 2 || limpo.length > 120) return { ok: false, erro: 'nome-invalido' };
  const s = await sessaoAtual();
  if (!s) return { ok: false, erro: 'sem-sessao' };
  const r = await chamar('/rest/v1/rpc/criar_empresa', { corpo: { p_nome: limpo }, token: s.access_token });
  return r.ok ? { ok: true, id: r.dados } : { ok: false, erro: 'falhou', status: r.status };
}

export async function listarEmpresas() {
  const s = await sessaoAtual();
  if (!s) return { ok: false, erro: 'sem-sessao', lista: [] };
  const r = await chamar('/rest/v1/empresas?select=id,nome,criada_em&order=criada_em.asc', { metodo: 'GET', token: s.access_token });
  return r.ok ? { ok: true, lista: r.dados ?? [] } : { ok: false, erro: 'falhou', lista: [] };
}

// A sessão permanece apenas na aba. Elimina a cópia persistente da versão antiga,
// sem remover cadastros históricos armazenados localmente.
try { localStorage.removeItem(CHAVE_SESSAO); } catch {}

// Confirma o usuário no serviço de Auth antes de carregar o cadastro.
export async function verificarSessao(s) {
  if(!s?.access_token || !s.user_id) return {ok:false,relogin:true,mensagem:'Entre novamente para continuar.'};
  const r=await chamar('/auth/v1/user',{metodo:'GET',token:s.access_token});
  if(!r.ok) return {ok:false,relogin:r.status===401||r.status===403,mensagem:mensagemErro(r.status)||'Não foi possível confirmar sua sessão. Entre novamente ou tente mais tarde.'};
  if(r.dados?.id!==s.user_id || r.dados?.is_anonymous===true) return {ok:false,relogin:true,mensagem:'Entre novamente para continuar.'};
  if(!r.dados?.email_confirmed_at) return {ok:false,relogin:true,mensagem:'Confirme seu e-mail antes de continuar.'};
  return {ok:true};
}

export async function papelDaEmpresa(empresa) {
 const s=await sessaoAtual();if(!s)throw Error('Entre novamente.');
 const r=await chamar('/rest/v1/vinculos?select=papel&empresa_id=eq.'+encodeURIComponent(empresa)+'&usuario_id=eq.'+encodeURIComponent(s.user_id),{metodo:'GET',token:s.access_token});
 const papel=r.dados?.[0]?.papel;
 if(!r.ok||!['dono','administrador','operador','leitor'].includes(papel))throw Error('Vínculo não autorizado.');
 return papel;
}
