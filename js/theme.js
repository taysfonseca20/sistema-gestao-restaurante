// Sistema de temas: 7 temas por tokens CSS, escolha por usuário (neste aparelho) e cor institucional por estabelecimento.

export const TEMAS = [
  { id: 'acolhedor', nome: 'Aconchego', descricao: 'creme e vinho-ameixa', amostra: '#741b35' },
  { id: 'rose', nome: 'Rosé', descricao: 'feminino e sofisticado', amostra: '#9d3c5c' },
  { id: 'botanico', nome: 'Botânico', descricao: 'verde natural', amostra: '#2f6b3d' },
  { id: 'lavanda', nome: 'Lavanda', descricao: 'feminino e contemporâneo', amostra: '#6a4fa3' },
  { id: 'minimalista', nome: 'Minimalista', descricao: 'neutro', amostra: '#3a3a37' },
  { id: 'executivo', nome: 'Executivo', descricao: 'azul profissional', amostra: '#1d4f91' },
  { id: 'dark', nome: 'Dark', descricao: 'modo escuro', amostra: '#20262c' },
];

export const TEMA_PADRAO = 'acolhedor';
const chaveTema = (uid) => `gestao-restaurante:tema:${uid || 'local'}`;

export function temaDoUsuario(uid) {
  try {
    const t = localStorage.getItem(chaveTema(uid));
    return TEMAS.some((x) => x.id === t) ? t : TEMA_PADRAO;
  } catch {
    return TEMA_PADRAO;
  }
}

export function salvarTemaDoUsuario(uid, id) {
  if (!TEMAS.some((x) => x.id === id)) return false;
  try {
    localStorage.setItem(chaveTema(uid), id);
    return true;
  } catch {
    return false;
  }
}

export function aplicarTema(id) {
  document.documentElement.dataset.tema = TEMAS.some((x) => x.id === id) ? id : TEMA_PADRAO;
}

export function corValida(hex) {
  return /^#[0-9a-fA-F]{6}$/.test(hex || '');
}

export function luminancia(hex) {
  const canais = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

export function contraste(a, b) {
  const la = luminancia(a);
  const lb = luminancia(b);
  const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (escuro + 0.05);
}

// Cor institucional só é aceita se permitir texto branco legível sobre ela (WCAG AA: 4,5:1).
export function corAceitavel(hex) {
  return corValida(hex) && contraste(hex, '#ffffff') >= 4.5;
}

export function textoSobre(hex) {
  return contraste(hex, '#ffffff') >= contraste(hex, '#111111') ? '#ffffff' : '#111111';
}

export function aplicarCorInstitucional(hex) {
  const estilo = document.documentElement.style;
  if (!corAceitavel(hex)) {
    estilo.removeProperty('--marca');
    estilo.removeProperty('--marca-texto');
    return;
  }
  estilo.setProperty('--marca', hex);
  estilo.setProperty('--marca-texto', textoSobre(hex));
}
