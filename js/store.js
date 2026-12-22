// Persistência local (localStorage) com versão de esquema.
// Limitação: dados ficam neste navegador/aparelho. Ainda não há login nem sincronização.

const CHAVE = 'gestao-restaurante:v1';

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

// Dados iniciais de referência, informados pela administradora. São editáveis e não são constantes do sistema.
function semente() {
  const campo = (valor, status = 'pendente') => ({ valor, status });
  return {
    versao: 1,
    empresa: {
      nomeFantasia: campo('Mundo dos Sabores'),
      segmento: campo('Restaurante, marmitas, encomendas e buffet'),
      regime: campo('Simples Nacional'),
      aberturaCnpj: campo('Outubro de 2018'),
      funcionamento: campo('Segunda a sexta-feira'),
      capacidade: campo('Aproximadamente 300 marmitas por dia'),
    },
    pontos: [
      { id: novoId(), nome: 'Secretaria', status: 'pendente' },
      { id: novoId(), nome: 'DNITT', status: 'pendente' },
      { id: novoId(), nome: 'Loja', status: 'pendente' },
    ],
    produtos: [
      { id: novoId(), nome: 'Marmita H06', precoCentavos: 2000, custoCentavos: null, status: 'pendente' },
    ],
    operadoras: [],
    beneficios: [
      { id: novoId(), nome: 'ValeCard', status: 'pendente' },
      { id: novoId(), nome: 'Vale Shopping', status: 'pendente' },
    ],
  };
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
    const dados = semente();
    salvar(dados);
    return dados;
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
