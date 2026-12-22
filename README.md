# Gestão Restaurante (provisório) — uso privado

PWA de gestão financeira para restaurantes. Primeiro caso: Mundo dos Sabores.
Base: projeto educacional `Sistema-financeiro-restaurante` (ver `legacy/`, mantido como referência).

## Estado atual (fase 1, em construção)
- Fundação PWA: manifesto, ícones, service worker (cache só do shell estático), layout responsivo com navegação inferior.
- Módulo 01 (cadastro e diagnóstico): dados da empresa com status por campo; pontos de venda, produtos (com preço e custo opcional), operadoras e benefícios, com status e remoção.
- Cálculos em centavos inteiros (`js/money.js`), com testes automatizados.
- Diagnóstico simples: pendências e margem bruta por produto, com a limitação indicada na própria tela.

## Autenticação (em validação)
- Cadastro, verificação de e-mail, login, recuperação e nova senha, sair. Implementados em `js/auth.js` com a API de Auth do Supabase, sem biblioteca externa.
- Antes de usar, preencha `js/config.js` com a URL do projeto e a chave **publicável**. Nunca coloque a chave secreta.
- No painel do Supabase, em Authentication: configure a Site URL e as Redirect URLs com o endereço onde o app será publicado.
- Ainda não validado contra um projeto real. O ambiente de desenvolvimento não alcançou o domínio do Supabase.
- Ainda não implementado: troca de senha com confirmação de identidade, MFA, listagem e encerramento remoto de sessões, perfis e permissões, isolamento por empresa no banco (RLS).

## Ainda não implementado
- Os dados do cadastro continuam só neste navegador/aparelho, mesmo com login. Sincronização entre aparelhos depende do banco com RLS.
- Sincronização entre aparelhos e backup automático.
- Edição de nome e preço de itens já cadastrados.
- Captura e leitura de documentos (câmera, galeria, OCR).
- Módulos 02 a 05 (fechamento diário, caixa, contas, dívidas).

## Como executar
```
npm start          # abre em http://localhost:8080
npm test           # 15 testes: cálculos, autenticação (com servidor simulado) e armazenamento

Os testes de autenticação não falam com o Supabase real. O teste de verdade do cadastro e do login ainda precisa ser feito no navegador, com um e-mail real.
```
Para instalar no celular, a versão precisa estar em HTTPS (por exemplo, em hospedagem gratuita). Em `localhost` o navegador aceita o service worker.

## Regras de negócio
- Valor ausente é diferente de zero.
- Margem: preço = custo + custo × margem(%) ÷ 100, igual à base original.
- Nenhum dado real deve ser publicado em ambiente aberto.
