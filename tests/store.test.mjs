import test from 'node:test';
import assert from 'node:assert/strict';

const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
};

const store = await import('../js/store.js');
const CHAVE = 'gestao-restaurante:v1';

test('primeiro uso grava os dados iniciais editáveis', () => {
  const d = store.carregar();
  assert.equal(d.pontos.length, 3);
  assert.equal(d.produtos[0].precoCentavos, 2000);
  assert.equal(d.produtos[0].status, 'pendente');
  assert.ok(memoria.has(CHAVE));
});

test('dados corrompidos bloqueiam gravações e não são sobrescritos', () => {
  memoria.set(CHAVE, '{isto não é json');
  store.carregar();
  assert.equal(store.estaBloqueado(), true);
  assert.equal(store.salvar({ versao: 1 }), false);
  assert.equal(memoria.get(CHAVE), '{isto não é json');
});
