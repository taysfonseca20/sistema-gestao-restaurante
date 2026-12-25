// Testes da autenticação com fetch simulado. Não falam com o Supabase real.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
};

globalThis.sessionStorage=globalThis.localStorage;
let respostaSimulada = null;
globalThis.fetch = async () => {
  if (respostaSimulada instanceof Error) throw respostaSimulada;
  const { status, corpo } = respostaSimulada;
  return { ok: status >= 200 && status < 300, status, json: async () => corpo };
};

const auth = await import('../js/auth.js');

beforeEach(() => {
  memoria.clear();
  respostaSimulada = null;
});

test('senha precisa de pelo menos 12 caracteres', () => {
  assert.match(auth.validarSenha('abc123'), /12 caracteres/);
  assert.match(auth.validarSenha('abcdefgh'), /12 caracteres/);
  assert.equal(auth.validarSenha('uma frase longa'), null);
});

test('cadastro com sucesso pede verificação de e-mail', async () => {
  respostaSimulada = { status: 200, corpo: { id: 'u1' } };
  const r = await auth.cadastrar('teste@exemplo.com', 'senha de teste 1234');
  assert.equal(r.ok, true);
  assert.match(r.mensagem, /verificação/);
});

test('cadastro com senha fraca nem chama o servidor', async () => {
  respostaSimulada = new Error('não deveria ser chamado');
  const r = await auth.cadastrar('teste@exemplo.com', 'fraca');
  assert.equal(r.ok, false);
});

test('erro de limite de tentativas mostra mensagem própria', async () => {
  respostaSimulada = { status: 429, corpo: {} };
  const r = await auth.entrar('teste@exemplo.com', 'senha de teste 1234');
  assert.equal(r.ok, false);
  assert.match(r.mensagem, /Muitas tentativas/);
});

test('login inválido responde mensagem genérica, sem revelar se a conta existe', async () => {
  respostaSimulada = { status: 400, corpo: { error: 'invalid_grant' } };
  const r = await auth.entrar('inexistente@exemplo.com', 'senha de teste 1234');
  assert.equal(r.ok, false);
  assert.match(r.mensagem, /incorretos/);
  assert.doesNotMatch(r.mensagem, /não existe|cadastrado/);
});

test('login válido grava a sessão sem a senha', async () => {
  respostaSimulada = {
    status: 200,
    corpo: { access_token: 'tok-a', refresh_token: 'tok-r', expires_in: 3600, user: { id: 'u1', email: 'a@b.com' } },
  };
  const r = await auth.entrar('a@b.com', 'senha de teste 1234');
  assert.equal(r.ok, true);
  const gravado = memoria.get('gestao-restaurante:sessao');
  assert.ok(gravado.includes('tok-a'));
  assert.equal(gravado.includes('senha de teste 1234'), false);
});

test('sessão expirada sem renovação é removida', async () => {
  memoria.set('gestao-restaurante:sessao', JSON.stringify({
    access_token: 'x', refresh_token: 'y', expires_at: Date.now() - 1000, email: 'a@b.com', user_id: 'u1',
  }));
  respostaSimulada = { status: 400, corpo: {} };
  assert.equal(await auth.sessaoAtual(), null);
  assert.equal(memoria.has('gestao-restaurante:sessao'), false);
});

test('sessão válida é devolvida sem chamar o servidor', async () => {
  const s = { access_token: 'x', refresh_token: 'y', expires_at: Date.now() + 3600_000, email: 'a@b.com', user_id: 'u1' };
  memoria.set('gestao-restaurante:sessao', JSON.stringify(s));
  respostaSimulada = new Error('não deveria ser chamado');
  assert.equal((await auth.sessaoAtual()).email, 'a@b.com');
});

test('sair limpa a sessão local mesmo sem conexão', async () => {
  memoria.set('gestao-restaurante:sessao', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Date.now() + 3600_000 }));
  respostaSimulada = new Error('sem rede');
  await auth.sair();
  assert.equal(memoria.has('gestao-restaurante:sessao'), false);
});

test('criarEmpresa recusa nome curto sem chamar o servidor', async () => {
  respostaSimulada = { status: 200, corpo: {} };
  const r = await auth.criarEmpresa(' a ');
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'nome-invalido');
});

test('listarEmpresas sem sessão não consulta nada', async () => {
  localStorage.removeItem('gestao-restaurante:sessao');
  const r = await auth.listarEmpresas();
  assert.equal(r.ok, false);
  assert.deepEqual(r.lista, []);
});

test('sessão autenticada com e-mail confirmado não precisa de segundo fator',async()=>{
  respostaSimulada={status:200,corpo:{id:'u1',email_confirmed_at:'2026-12-25T12:00:00Z',is_anonymous:false,factors:[]}};
  assert.deepEqual(await auth.verificarSessao({user_id:'u1',access_token:'teste'}),{ok:true});
});
test('e-mail não confirmado e usuário anônimo são recusados',async()=>{
  respostaSimulada={status:200,corpo:{id:'u1',email_confirmed_at:null}};
  assert.equal((await auth.verificarSessao({user_id:'u1',access_token:'teste'})).relogin,true);
  respostaSimulada={status:200,corpo:{id:'u1',email_confirmed_at:'2026-12-25',is_anonymous:true}};
  assert.equal((await auth.verificarSessao({user_id:'u1',access_token:'teste'})).ok,false);
});
test('sessão revogada ou token com usuário diferente não libera o cadastro',async()=>{
  respostaSimulada={status:401,corpo:{}};
  assert.equal((await auth.verificarSessao({user_id:'u1',access_token:'teste'})).relogin,true);
  respostaSimulada={status:200,corpo:{id:'u2',email_confirmed_at:'2026-12-25'}};
  assert.equal((await auth.verificarSessao({user_id:'u1',access_token:'teste'})).ok,false);
});
