# Gestão Restaurante (provisório) — uso privado

> Atualização 25/12/2026 — versão 20261225-4: acesso por e-mail confirmado e senha, sem aplicativo autenticador obrigatório. O cadastro seguro e o isolamento por empresa já foram implantados. As seções abaixo registram etapas anteriores; consulte docs/REQUISITOS_E_METODO.md para os requisitos atuais.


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

## Roteiro (decisões consolidadas)

Ordem de construção. Cada etapa só avança após validação da proprietária.

1. **Conferência:** tela de revisão com confirmação em grupo (etapa atual).
2. **Leitura por regras** para planilhas (Excel, CSV) e textos (TXT), sem inteligência artificial.
3. **Modelos prontos** para baixar e preencher (cadastros: produtos, preços, fornecedores, pontos de venda).
4. **Word (DOCX)** pela leitura por regras; **PDF** pelo Google Document AI, somente após aprovação e avaliação de privacidade.

Próximos blocos, só após autorização (não implementados):
- Fechamento diário com foto do relatório final do restaurante (sem dados de cartão).
- Notas e comprovantes de compra: leitura da foto, ocultação de CPF, transformação em despesas.
- Resultado do período = receitas (relatórios finais) − despesas (compras). Não substitui contabilidade.
- Controle de estoque e análise de custos e preços: fora desta etapa.

Restrições registradas:
- Sessão de login guardada no navegador: limitação da hospedagem atual (GitHub Pages).
- Nenhum dado real de cliente neste repositório.
- Ilustrações de pratos: biblioteca própria, sem fotos de terceiros nem geração paga.
