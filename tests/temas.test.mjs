import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEMAS, contraste, corAceitavel, textoSobre, corValida } from '../js/theme.js';

const css = readFileSync(new URL('../css/temas.css', import.meta.url), 'utf8');

function tokens(bloco) {
  const mapa = {};
  for (const [, nome, valor] of bloco.matchAll(/--([a-z-]+):\s*([^;]+);/g)) mapa[nome] = valor.trim();
  return mapa;
}

const blocos = { minimalista: tokens(css.match(/:root\s*\{([^}]*)\}/)[1]) };
for (const [, id, corpo] of css.matchAll(/html\[data-tema="(\w+)"\]\s*\{([^}]*)\}/g)) blocos[id] = tokens(corpo);

const PARES = [
  ['texto', 'fundo', 4.5], ['texto', 'superficie', 4.5], ['texto-suave', 'superficie', 4.5],
  ['texto-suave', 'fundo', 4.5], ['marca-texto', 'marca', 4.5], ['marca', 'superficie', 4.5],
  ['alerta-texto', 'alerta-fundo', 4.5], ['ok-texto', 'ok-fundo', 4.5], ['texto', 'alerta-fundo', 4.5],
  ['foco', 'superficie', 3],
  ['titulo','superficie',4.5], ['titulo','fundo',4.5], ['nav-ativo-texto','nav-ativo',4.5],
];

test('os sete temas existem no CSS e na lista de temas', () => {
  for (const t of TEMAS) assert.ok(blocos[t.id], `tema ${t.id} sem tokens`);
  assert.equal(TEMAS.length, 7);
});

for (const [id, t] of Object.entries(blocos)) {
  test(`tema ${id} atende contraste mínimo (WCAG AA)`, () => {
    for (const [a, b, minimo] of PARES) {
      const r = contraste(t[a], t[b]);
      assert.ok(r >= minimo, `${id}: ${a} sobre ${b} = ${r.toFixed(2)}, precisa de ${minimo}`);
    }
  });
}

test('cor institucional precisa de contraste com texto branco', () => {
  assert.equal(corAceitavel('#1d4f91'), true);
  assert.equal(corAceitavel('#f5e27a'), false); // amarelo claro, ilegível com texto branco
  assert.equal(corAceitavel('azul'), false);
  assert.equal(corValida('#1D4F91'), true);
});

test('texto sobre a cor institucional é legível', () => {
  assert.equal(textoSobre('#1d4f91'), '#ffffff');
  assert.equal(textoSobre('#f5e27a'), '#111111');
});
