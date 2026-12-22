import test from 'node:test';
import assert from 'node:assert/strict';
import { reaisParaCentavos, precoComMargem, margemPct, receita, lucroLiquido } from '../js/money.js';

test('converte texto em reais para centavos', () => {
  assert.equal(reaisParaCentavos('20'), 2000);
  assert.equal(reaisParaCentavos('12,5'), 1250);
  assert.equal(reaisParaCentavos('R$ 1.234,56'), 123456);
  assert.equal(reaisParaCentavos('1.234'), null); // ambíguo: rejeita
  assert.equal(reaisParaCentavos('-3'), null);
  assert.equal(reaisParaCentavos(''), null);
});

test('preço com margem segue a regra original (custo + custo × margem / 100)', () => {
  assert.equal(precoComMargem(1000, 40), 1400);
  assert.equal(precoComMargem(999, 33), 1329);
});

test('margem percentual sobre o preço de venda', () => {
  assert.equal(margemPct(2000, 1400), 30);
  assert.equal(margemPct(0, 100), null);
});

test('receita e lucro líquido em centavos', () => {
  const r = receita(2000, 300);
  assert.equal(r, 600000);
  assert.equal(lucroLiquido(r, 1400 * 300), 180000);
});
