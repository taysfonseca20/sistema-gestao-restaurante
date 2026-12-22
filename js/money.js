// Funções financeiras determinísticas. Todos os valores monetários são inteiros em centavos.
// Regras preservadas da base original: preço = custo + custo × margem(%) / 100.

export function reaisParaCentavos(texto) {
  if (texto === null || texto === undefined) return null;
  let s = String(texto).replace(/\s/g, '').replace(/^R\$/, '');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [inteiro, dec = ''] = s.split('.');
  return Number(inteiro) * 100 + Number((dec + '00').slice(0, 2));
}

export function formatarBRL(centavos) {
  if (centavos === null || centavos === undefined) return 'não informado';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100);
}

// margemPct em percentual (ex.: 40 para 40%). Arredonda para o centavo mais próximo.
export function precoComMargem(custoCentavos, margemPct) {
  const bp = Math.round(margemPct * 100); // pontos-base
  return Math.round((custoCentavos * (10000 + bp)) / 10000);
}

export function receita(precoCentavos, quantidade) {
  return precoCentavos * quantidade;
}

export function lucroLiquido(receitaCentavos, custoTotalCentavos) {
  return receitaCentavos - custoTotalCentavos;
}

// Margem percentual sobre o preço de venda, com duas casas decimais.
export function margemPct(precoCentavos, custoCentavos) {
  if (!precoCentavos) return null;
  return Math.round(((precoCentavos - custoCentavos) * 10000) / precoCentavos) / 100;
}
