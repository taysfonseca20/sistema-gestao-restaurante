import test from 'node:test';
import assert from 'node:assert/strict';

const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
};

const store = await import('../js/store.js');
const CHAVE = 'gestao-restaurante:v2';

test('estabelecimento novo começa vazio, sem dados de cliente no código', () => {
  const d = store.carregar();
  assert.equal(d.pontos.length, 0);
  assert.equal(d.produtos.length, 0);
  assert.equal(d.beneficios.length, 0);
  assert.equal(memoria.has(CHAVE), false);
});

test('dados corrompidos bloqueiam gravações e não são sobrescritos', () => {
  memoria.set(CHAVE, '{isto não é json');
  store.carregar();
  assert.equal(store.estaBloqueado(), true);
  assert.equal(store.salvar({ versao: 1 }), false);
  assert.equal(memoria.get(CHAVE), '{isto não é json');
});
