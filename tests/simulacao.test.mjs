// Simulação com empresas fictícias geradas em massa (100 perfis, sementes fixas para repetir o resultado).
// Testa a lógica pura: dinheiro, margens, formatação e senhas. Não toca em rede nem em banco real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reaisParaCentavos, formatarBRL, precoComMargem, margemPct, receita, lucroLiquido } from '../js/money.js';

// Gerador pseudoaleatório determinístico (mesma semente = mesmos dados).
function gerador(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TOTAL = 100;
const empresas = Array.from({ length: TOTAL }, (_, i) => {
  const r = gerador(i + 1);
  const produtos = Array.from({ length: 1 + Math.floor(r() * 30) }, () => ({
    custo: 100 + Math.floor(r() * 5000),        // centavos
    margem: Math.floor(r() * 150),               // %
    qtd: Math.floor(r() * 500),
  }));
  return { id: i + 1, produtos };
});

test(`simulação: ${TOTAL} empresas, preço = custo + margem, sem valor negativo`, () => {
  let total = 0;
  for (const e of empresas) {
    for (const p of e.produtos) {
      const preco = precoComMargem(p.custo, p.margem);
      assert.ok(Number.isInteger(preco), `empresa ${e.id}: preço não é inteiro`);
      assert.ok(preco >= p.custo, `empresa ${e.id}: preço menor que custo`);
      total++;
    }
  }
  assert.ok(total > 0);
});

test('simulação: margem calculada volta ao percentual usado no preço', () => {
  for (const e of empresas) {
    for (const p of e.produtos) {
      if (p.custo === 0) continue;
      const preco = precoComMargem(p.custo, p.margem);
      const m = margemPct(preco, p.custo);
      // margemPct é sobre o preço; a conversão inversa precisa bater com arredondamento de até 0,1 p.p.
      const esperado = ((preco - p.custo) / preco) * 100;
      assert.ok(Math.abs(m - esperado) <= 0.1, `empresa ${e.id}: margem ${m} ≠ ${esperado}`);
    }
  }
});

test('simulação: receita e lucro de cada empresa fecham a conta (sem arredondamento perdido)', () => {
  for (const e of empresas) {
    let rec = 0;
    let custo = 0;
    for (const p of e.produtos) {
      const preco = precoComMargem(p.custo, p.margem);
      rec += receita(preco, p.qtd);
      custo += p.custo * p.qtd;
    }
    assert.equal(lucroLiquido(rec, custo), rec - custo, `empresa ${e.id}`);
  }
});

test('simulação: formatação e leitura de valores em reais são inversas', () => {
  for (let i = 0; i < TOTAL; i++) {
    const cents = Math.floor(gerador(i + 500)() * 9_999_999);
    const texto = formatarBRL(cents);
    assert.equal(reaisParaCentavos(texto), cents, `valor ${cents} → "${texto}"`);
  }
});

test('simulação: entradas inválidas de valor são recusadas, não viram zero', () => {
  for (const ruim of ['abc', '12,3,4', '-5', '', '  ', '1.2.3,4x']) {
    assert.equal(reaisParaCentavos(ruim), null, `aceitou "${ruim}"`);
  }
});
