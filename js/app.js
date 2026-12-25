import { carregar, salvar, STATUS, novoId, estaBloqueado } from './store.js';
import { reaisParaCentavos, formatarBRL, margemPct } from './money.js';
import { sessaoAtual, cadastrar, entrar, recuperarSenha, definirNovaSenha, sair, lerRetornoEmail, configurado } from './auth.js';
import { TEMAS, temaDoUsuario, salvarTemaDoUsuario, aplicarTema, aplicarCorInstitucional, corAceitavel, corValida, contraste } from './theme.js';

let sessao = null;
let tokenRecuperacao = null;
let avisoRetorno = '';

const CAMPOS_EMPRESA = [
  ['razaoSocial', 'Razão social'], ['nomeFantasia', 'Nome fantasia'], ['cnpj', 'CNPJ'],
  ['aberturaCnpj', 'Data de abertura'], ['regime', 'Regime tributário'], ['segmento', 'Segmento'],
  ['responsaveis', 'Responsáveis'], ['endereco', 'Endereço'], ['funcionamento', 'Dias e horários de funcionamento'],
  ['capacidade', 'Capacidade produtiva'], ['modeloComercial', 'Modelo de comercialização'],
];

const COLECOES = {
  pontos: { titulo: 'Pontos de venda', rotulo: 'Nome do ponto' },
  produtos: { titulo: 'Produtos', rotulo: 'Nome do produto' },
  operadoras: { titulo: 'Operadoras de pagamento', rotulo: 'Nome da operadora (ex.: Rede, Stone)' },
  beneficios: { titulo: 'Empresas de benefícios', rotulo: 'Nome do benefício (ex.: Ticket, Alelo)' },
};

const ROTAS = {
  '/inicio': { aba: 'inicio', titulo: 'Início', fn: telaInicio },
  '/caixa': { aba: 'caixa', titulo: 'Caixa', fn: () => emBreve('Caixa', ['Entradas e saídas por ponto', 'Fechamento diário']) },
  '/registrar': { aba: 'registrar', titulo: 'Registrar', fn: () => emBreve('Registrar', ['Fotografar comprovante', 'Registrar venda, compra, despesa, recebimento e pagamento']) },
  '/financeiro': { aba: 'financeiro', titulo: 'Financeiro', fn: () => emBreve('Financeiro', ['Contas a pagar e a receber', 'Dívidas e recuperação financeira']) },
  '/mais': { aba: 'mais', titulo: 'Mais', fn: telaMais },
  '/cadastro': { aba: 'mais', titulo: 'Cadastro da empresa', fn: telaCadastro },
  '/diagnostico': { aba: 'mais', titulo: 'Diagnóstico', fn: telaDiagnostico },
  '/conferencia': { aba: 'mais', titulo: 'Conferir informações', fn: telaConferencia },
};

const app = document.getElementById('app');

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function etiqueta(status) {
  return `<span class="etiqueta ${esc(status)}">${esc(STATUS[status] || 'Não informado')}</span>`;
}

function selectStatus(atual, attrs) {
  const opcoes = Object.entries(STATUS)
    .map(([k, v]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${v}</option>`).join('');
  return `<select aria-label="Status" ${attrs}>${opcoes}</select>`;
}

function aviso(texto) {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (el.hidden = true), 2600);
}

function gravar(dados) {
  if (estaBloqueado()) {
    aviso('Dados existentes não puderam ser lidos. Nada foi alterado para proteger suas informações.');
    return false;
  }
  if (!salvar(dados)) {
    aviso('Não foi possível salvar neste aparelho. Verifique o espaço de armazenamento.');
    return false;
  }
  aviso('Salvo neste aparelho.');
  return true;
}

function emBreve(titulo, itens) {
  return `
    <h1>${esc(titulo)}</h1>
    <div class="cartao emBreve">
      <p><strong>Ainda não disponível.</strong> Este módulo entra nas próximas etapas, depois da validação do Módulo 01.</p>
      <ul>${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
    </div>`;
}

function telaInicio() {
  const d = carregar();
  const pendentes = contarPendencias(d);
  return `
    <h1>${esc(d.empresa.nomeFantasia?.valor || 'Minha empresa')}</h1>
    <div class="grade">
      <div class="cartao"><div class="rotulo">Pontos de venda</div><div class="numero">${d.pontos.length}</div></div>
      <div class="cartao"><div class="rotulo">Produtos</div><div class="numero">${d.produtos.length}</div></div>
      <div class="cartao"><div class="rotulo">Itens pendentes</div><div class="numero">${pendentes}</div></div>
    </div>
    <div class="cartao">
      <p>Os dados de faturamento, saldo e recebimentos aparecerão aqui quando os módulos de caixa e financeiro estiverem prontos.</p>
      <div class="acoes"><a class="botao secundario" href="#/cadastro">Completar cadastro</a><a class="botao secundario" href="#/diagnostico">Ver diagnóstico</a></div>
    </div>`;
}

function contarPendencias(d) {
  let n = 0;
  for (const [campo] of CAMPOS_EMPRESA) {
    if (d.empresa[campo] && d.empresa[campo].status !== 'confirmado') n++;
  }
  for (const k of Object.keys(COLECOES)) {
    n += d[k].filter((i) => i.status !== 'confirmado').length;
  }
  return n;
}

function telaCadastro() {
  const d = carregar();
  const campos = CAMPOS_EMPRESA.map(([k, rotulo]) => {
    const c = d.empresa[k] || { valor: '', status: 'nao_informado' };
    return `
      <label for="e-${k}">${esc(rotulo)}</label>
      <div class="linha">
        <input id="e-${k}" name="${k}" value="${esc(c.valor)}">
        ${selectStatus(c.status, `name="${k}__status"`)}
      </div>`;
  }).join('');

  const listas = Object.entries(COLECOES).map(([chave, cfg]) => `
    <h2>${esc(cfg.titulo)}</h2>
    <div class="cartao">
      ${d[chave].length === 0 ? '<p class="vazio">Nenhum item cadastrado.</p>' : `
      <ul class="lista">
        ${d[chave].map((i) => `
          <li>
            <span>${esc(i.nome)}${chave === 'produtos' ? ` — ${esc(formatarBRL(i.precoCentavos))}` : ''}</span>
            <span class="acoes">
              ${selectStatus(i.status, `data-status-de="${chave}" data-id="${esc(i.id)}"`)}
              <button type="button" class="botao perigo" data-acao="remover" data-colecao="${chave}" data-id="${esc(i.id)}">Remover</button>
            </span>
          </li>`).join('')}
      </ul>`}
      <form data-form="novo" data-colecao="${chave}" class="linha" style="margin-top:12px">
        <div><label for="n-${chave}">${esc(cfg.rotulo)}</label><input id="n-${chave}" name="nome" required></div>
        ${chave === 'produtos' ? `
          <div><label for="p-${chave}">Preço (R$)</label><input id="p-${chave}" name="preco" inputmode="decimal" placeholder="12,50"></div>
          <div><label for="c-${chave}">Custo (R$)</label><input id="c-${chave}" name="custo" inputmode="decimal" placeholder="opcional"></div>` : ''}
        <button class="botao" type="submit">Adicionar</button>
      </form>
    </div>`).join('');

  return `
    <h1>Cadastro da empresa</h1>
    <p class="pequeno">Preencha aos poucos. Nada é obrigatório. Cada informação mostra se está confirmada, estimada, pendente ou não informada.</p>
    <h2>Dados da empresa</h2>
    <form data-form="empresa" class="cartao">
      ${campos}
      <div style="margin-top:14px"><button class="botao" type="submit">Salvar dados da empresa</button></div>
    </form>
    ${listas}
    <p class="pequeno">Edição de nome e preço de itens já cadastrados ainda não está disponível: remova e cadastre de novo.</p>`;
}

function telaDiagnostico() {
  const d = carregar();
  const linhas = d.produtos.map((p) => {
    if (p.precoCentavos == null) return `<li><span>${esc(p.nome)}</span><span class="pequeno">Preço não informado</span></li>`;
    if (p.custoCentavos == null) return `<li><span>${esc(p.nome)} (${esc(formatarBRL(p.precoCentavos))})</span><span class="pequeno">Custo não informado</span></li>`;
    const m = margemPct(p.precoCentavos, p.custoCentavos);
    return `<li><span>${esc(p.nome)} (${esc(formatarBRL(p.precoCentavos))})</span><span>Margem bruta ${esc(String(m).replace('.', ','))}%</span></li>`;
  }).join('');
  return `
    <h1>Diagnóstico</h1>
    <div class="cartao">
      <div class="rotulo">Itens pendentes de confirmação</div>
      <div class="numero">${contarPendencias(d)}</div>
      <p><a href="#/conferencia">Conferir agora</a></p>
    </div>
    <h2>Margem por produto</h2>
    <div class="cartao">
      ${d.produtos.length ? `<ul class="lista">${linhas}</ul>` : '<p class="vazio">Nenhum produto cadastrado.</p>'}
      <p class="pequeno">Margem bruta = (preço − custo informado) ÷ preço. Não inclui embalagem, perdas, taxas, tributos nem custos indiretos, que ainda não estão no sistema.</p>
    </div>`;
}

function telaConferencia() {
  const d = carregar();
  const itens = [];
  for (const [campo, rotulo] of CAMPOS_EMPRESA) {
    const c = d.empresa[campo];
    if (c && c.status !== 'confirmado') itens.push({ rotulo, valor: c.valor || '—', status: c.status });
  }
  for (const [k, cfg] of Object.entries(COLECOES)) {
    for (const i of d[k]) {
      if (i.status !== 'confirmado') itens.push({ rotulo: cfg.titulo, valor: i.nome || '—', status: i.status });
    }
  }
  if (!itens.length) {
    return `<h1>Conferir informações</h1>
      <div class="cartao"><p class="vazio">Nada para conferir agora. Quando você cadastrar ou importar informações, elas aparecem aqui antes de serem confirmadas.</p></div>`;
  }
  const linhas = itens.map((i) => `<li><span><strong>${esc(i.rotulo)}:</strong> ${esc(String(i.valor))}</span><span class="pequeno">${esc(STATUS[i.status] || i.status)}</span></li>`).join('');
  return `
    <h1>Conferir informações</h1>
    <p class="pequeno">Confira a lista abaixo. Se estiver tudo certo, confirme de uma vez. Você pode corrigir cada informação no cadastro depois.</p>
    <div class="cartao">
      <div class="rotulo">Aguardando confirmação: ${itens.length}</div>
      <ul class="lista">${linhas}</ul>
      <form data-form="confirmar-tudo" style="margin-top:14px">
        <button class="botao" type="submit">Confirmar tudo</button>
      </form>
    </div>`;
}

function telaMais() {
  return `
    <h1>Mais</h1>
    ${telaAparencia()}
    <div class="cartao"><a href="#/cadastro">Cadastro da empresa</a></div>
    <div class="cartao"><a href="#/diagnostico">Diagnóstico</a></div>
    <div class="cartao"><p class="pequeno">Conta: ${esc(sessao?.email || '')}</p><button type="button" class="botao secundario" data-acao="sair">Sair</button></div>
    <div class="cartao">
      <h2 style="margin-top:0">Sobre esta versão</h2>
      <ul>
        <li>Dados guardados apenas neste aparelho e navegador.</li>
        <li>Ainda sem login. Não use com dados reais de terceiros até que a autenticação seja implementada.</li>
        <li>Sem backup automático ainda.</li>
      </ul>
    </div>`;
}


function telaAuth(rota) {
  if (!configurado()) {
    return `<h1>Entrar</h1><div class="cartao"><p><strong>Configuração pendente.</strong> O projeto de autenticação ainda não foi conectado a este aplicativo.</p></div>`;
  }
  const aviso = avisoRetorno ? `<div class="cartao"><p>${esc(avisoRetorno)}</p></div>` : '';
  const senhaRegra = '<p class="pequeno">Mínimo de 8 caracteres, com letras e números.</p>';
  if (rota === '/cadastrar') return `
    <h1>Criar conta</h1>${aviso}
    <form data-form="auth-cadastrar" class="cartao">
      <label for="c-email">E-mail</label><input id="c-email" name="email" type="email" autocomplete="email" required>
      <label for="c-senha">Senha</label><input id="c-senha" name="senha" type="password" autocomplete="new-password" required>
      ${senhaRegra}
      <div style="margin-top:14px"><button class="botao" type="submit">Criar conta</button></div>
    </form>
    <p><a href="#/entrar">Já tenho conta</a></p>`;
  if (rota === '/recuperar') return `
    <h1>Recuperar senha</h1>${aviso}
    <form data-form="auth-recuperar" class="cartao">
      <label for="r-email">E-mail cadastrado</label><input id="r-email" name="email" type="email" autocomplete="email" required>
      <div style="margin-top:14px"><button class="botao" type="submit">Enviar instruções</button></div>
    </form>
    <p><a href="#/entrar">Voltar</a></p>`;
  if (rota === '/nova-senha') return `
    <h1>Nova senha</h1>${aviso}
    <form data-form="auth-nova-senha" class="cartao">
      <label for="n-senha">Nova senha</label><input id="n-senha" name="senha" type="password" autocomplete="new-password" required>
      ${senhaRegra}
      <div style="margin-top:14px"><button class="botao" type="submit">Salvar nova senha</button></div>
    </form>`;
  return `
    <h1>Entrar</h1>${aviso}
    <form data-form="auth-entrar" class="cartao">
      <label for="l-email">E-mail</label><input id="l-email" name="email" type="email" autocomplete="username" required>
      <label for="l-senha">Senha</label><input id="l-senha" name="senha" type="password" autocomplete="current-password" required>
      <div style="margin-top:14px"><button class="botao" type="submit">Entrar</button></div>
    </form>
    <p class="acoes"><a href="#/cadastrar">Criar conta</a> · <a href="#/recuperar">Esqueci a senha</a></p>`;
}

function aplicarAparencia() {
  aplicarTema(temaDoUsuario(sessao?.user_id));
  const cor = carregar().identidade?.corInstitucional;
  aplicarCorInstitucional(cor && corValida(cor) ? cor : '');
}

function telaAparencia() {
  const d = carregar();
  const temaAtual = temaDoUsuario(sessao?.user_id);
  const cor = d.identidade?.corInstitucional || '';
  return `
    <h2>Aparência</h2>
    <form data-form="aparencia" class="cartao">
      <label for="a-tema">Tema (vale só para você, neste aparelho)</label>
      <select id="a-tema" name="tema">
        ${TEMAS.map((t) => `<option value="${esc(t.id)}" ${t.id === temaAtual ? 'selected' : ''}>${esc(t.nome)} — ${esc(t.descricao)}</option>`).join('')}
      </select>
      <label for="a-cor">Cor institucional (opcional, ex.: #1d4f91)</label>
      <input id="a-cor" name="cor" value="${esc(cor)}" placeholder="#RRGGBB" autocomplete="off">
      <p class="pequeno">A cor precisa ter contraste suficiente com texto branco. Se não tiver, o app recusa.</p>
      <div style="margin-top:14px"><button class="botao" type="submit">Salvar aparência</button></div>
    </form>`;
}

function render() {
  aplicarAparencia();
  const hash = location.hash.replace(/^#/, '') || '/inicio';
  const barra = document.querySelector('.barra');
  if (!sessao) {
    const rotasAuth = ['/entrar', '/cadastrar', '/recuperar', '/nova-senha'];
    const rota = rotasAuth.includes(hash) ? hash : '/entrar';
    barra.hidden = true;
    document.getElementById('titulo').textContent = 'Gestão Restaurante';
    app.innerHTML = telaAuth(rota);
    window.scrollTo(0, 0);
    return;
  }
  barra.hidden = false;
  const rota = ROTAS[hash] || ROTAS['/inicio'];
  document.getElementById('titulo').textContent = rota.titulo;
  document.querySelectorAll('.barra a').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === rota.aba));
  app.innerHTML = rota.fn();
  window.scrollTo(0, 0);
}

document.addEventListener('submit', (e) => {
  const f = e.target;
  const tipo = f.dataset.form;
  if (!tipo || tipo.startsWith('auth-')) return;
  e.preventDefault();
  const fd = new FormData(f);
  const d = carregar();

  if (tipo === 'confirmar-tudo') {
    for (const [campo] of CAMPOS_EMPRESA) {
      if (d.empresa[campo] && d.empresa[campo].status !== 'confirmado') d.empresa[campo].status = 'confirmado';
    }
    for (const k of Object.keys(COLECOES)) {
      for (const i of d[k]) if (i.status !== 'confirmado') i.status = 'confirmado';
    }
    if (gravar(d)) { aviso('Tudo conferido.'); render(); }
    return;
  }

  if (tipo === 'aparencia') {
    const cor = String(fd.get('cor') || '').trim();
    if (cor && !corValida(cor)) return aviso('Cor inválida. Use o formato #1d4f91.');
    if (cor && !corAceitavel(cor)) return aviso(`Esta cor tem contraste de ${contraste(cor, '#ffffff').toFixed(1)}:1 com texto branco. Escolha uma mais escura.`);
    salvarTemaDoUsuario(sessao?.user_id, String(fd.get('tema') || ''));
    d.identidade = { ...(d.identidade || {}), corInstitucional: cor || null };
    if (gravar(d)) {
      aplicarAparencia();
      aviso('Aparência salva.');
      render();
    }
    return;
  }

  if (tipo === 'empresa') {
    for (const [k] of CAMPOS_EMPRESA) {
      d.empresa[k] = {
        valor: String(fd.get(k) || '').trim(),
        status: String(fd.get(`${k}__status`) || 'nao_informado'),
      };
    }
  } else if (tipo === 'novo') {
    const colecao = f.dataset.colecao;
    const nome = String(fd.get('nome') || '').trim();
    if (!nome) return aviso('Informe o nome.');
    const item = { id: novoId(), nome, status: 'pendente' };
    if (colecao === 'produtos') {
      const precoTxt = String(fd.get('preco') || '');
      const custoTxt = String(fd.get('custo') || '');
      const preco = precoTxt ? reaisParaCentavos(precoTxt) : null;
      const custo = custoTxt ? reaisParaCentavos(custoTxt) : null;
      if (precoTxt && preco === null) return aviso('Preço inválido. Use o formato 12,50.');
      if (custoTxt && custo === null) return aviso('Custo inválido. Use o formato 12,50.');
      item.precoCentavos = preco;
      item.custoCentavos = custo;
    }
    d[colecao].push(item);
  }
  if (gravar(d)) render();
});

document.addEventListener('change', (e) => {
  const s = e.target;
  if (!s.dataset.statusDe) return;
  const d = carregar();
  const item = d[s.dataset.statusDe].find((i) => i.id === s.dataset.id);
  if (!item) return;
  item.status = s.value;
  if (gravar(d)) render();
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao="remover"]');
  if (!b) return;
  if (!confirm('Remover este item? Ele deixa de aparecer, mas o histórico de alterações não é mantido nesta versão.')) return;
  const d = carregar();
  d[b.dataset.colecao] = d[b.dataset.colecao].filter((i) => i.id !== b.dataset.id);
  if (gravar(d)) render();
});

document.addEventListener('submit', async (e) => {
  const f = e.target;
  const tipo = f.dataset.form || '';
  if (!tipo.startsWith('auth-')) return;
  e.preventDefault();
  const fd = new FormData(f);
  const botao = f.querySelector('button[type="submit"]');
  if (botao) botao.disabled = true;
  try {
    if (tipo === 'auth-cadastrar') {
      const r = await cadastrar(String(fd.get('email')).trim(), String(fd.get('senha')));
      aviso(r.mensagem);
      if (r.ok) location.hash = '#/entrar';
    } else if (tipo === 'auth-entrar') {
      const r = await entrar(String(fd.get('email')).trim(), String(fd.get('senha')));
      if (!r.ok) return aviso(r.mensagem);
      sessao = r.sessao;
      avisoRetorno = '';
      location.hash = '#/inicio';
      render();
    } else if (tipo === 'auth-recuperar') {
      aviso(await recuperarSenha(String(fd.get('email')).trim()));
    } else if (tipo === 'auth-nova-senha') {
      const r = await definirNovaSenha(tokenRecuperacao, String(fd.get('senha')));
      if (!r.ok) return aviso(r.mensagem);
      tokenRecuperacao = null;
      avisoRetorno = 'Senha alterada. Entre com a nova senha.';
      location.hash = '#/entrar';
      render();
    }
  } finally {
    if (botao) botao.disabled = false;
  }
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-acao="sair"]');
  if (!b) return;
  await sair();
  sessao = null;
  location.hash = '#/entrar';
  render();
});

window.addEventListener('hashchange', render);

async function iniciar() {
  const retorno = lerRetornoEmail();
  if (retorno) {
    if (retorno.tipo === 'recovery' && retorno.accessToken) {
      tokenRecuperacao = retorno.accessToken;
      avisoRetorno = 'Defina sua nova senha.';
      location.hash = '#/nova-senha';
    } else if (retorno.erro) {
      avisoRetorno = 'O link não é válido ou expirou. Solicite um novo.';
    } else {
      avisoRetorno = 'E-mail verificado. Agora entre com sua senha.';
    }
  }
  sessao = await sessaoAtual();
  render();
}
iniciar();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
