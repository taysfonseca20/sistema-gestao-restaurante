// Persistência local (localStorage) com versão de esquema.
// Limitação: dados ficam neste navegador/aparelho. Ainda não há login nem sincronização.

const CHAVE = 'gestao-restaurante:v2';
// Versão anterior (v1) continha dados de teste do primeiro protótipo: não é mais lida nem usada.
try { localStorage.removeItem('gestao-restaurante:v1'); } catch { /* sem armazenamento */ }

export const STATUS = {
  confirmado: 'Confirmado',
  estimado: 'Estimado',
  pendente: 'Pendente',
  nao_informado: 'Não informado',
};

let bloqueado = false;

export function estaBloqueado() {
  return bloqueado;
}

export function novoId() {
  return (crypto.randomUUID && crypto.randomUUID()) || Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function vazio() {
  return { versao: 1, empresa: {}, pontos: [], produtos: [], operadoras: [], beneficios: [] };
}

export function carregar() {
  let raw;
  try {
    raw = localStorage.getItem(CHAVE);
  } catch {
    return vazio();
  }
  if (raw === null) {
    // Estabelecimento novo: começa vazio. Nenhum dado de cliente fica no código.
    return vazio();
  }
  try {
    return JSON.parse(raw);
  } catch {
    // Não sobrescreve dados ilegíveis: bloqueia gravações até intervenção.
    bloqueado = true;
    return vazio();
  }
}

export function salvar(dados) {
  if (bloqueado) return false;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}

export function exportarJson(dados) {
  return JSON.stringify(dados, null, 2);
}
