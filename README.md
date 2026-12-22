# Gestão Restaurante (provisório) — uso privado

PWA de gestão financeira para restaurantes. Primeiro caso: Mundo dos Sabores.
Base: projeto educacional `Sistema-financeiro-restaurante` (ver `legacy/`, mantido como referência).

## Estado atual (fase 1, em construção)
- Fundação PWA: manifesto, ícones, service worker (cache só do shell estático), layout responsivo com navegação inferior.
- Módulo 01 (cadastro e diagnóstico): dados da empresa com status por campo; pontos de venda, produtos (com preço e custo opcional), operadoras e benefícios, com status e remoção.
- Cálculos em centavos inteiros (`js/money.js`), com testes automatizados.
- Diagnóstico simples: pendências e margem bruta por produto, com a limitação indicada na própria tela.

## Ainda não implementado
- Login e recuperação de acesso. Os dados ficam só neste navegador/aparelho.
- Sincronização entre aparelhos e backup automático.
- Edição de nome e preço de itens já cadastrados.
- Captura e leitura de documentos (câmera, galeria, OCR).
- Módulos 02 a 05 (fechamento diário, caixa, contas, dívidas).

## Como executar
```
npm start          # abre em http://localhost:8080
npm test           # testes de cálculo
```
Para instalar no celular, a versão precisa estar em HTTPS (por exemplo, em hospedagem gratuita). Em `localhost` o navegador aceita o service worker.

## Regras de negócio
- Valor ausente é diferente de zero.
- Margem: preço = custo + custo × margem(%) ÷ 100, igual à base original.
- Nenhum dado real deve ser publicado em ambiente aberto.
