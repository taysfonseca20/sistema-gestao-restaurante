# Fase 2B — implementação e homologação (26/12/2026)

**Status atual: layout aprovado; implementação candidata na branch fase-2b-cardapio-compras; não publicada; homologação integral pendente.**

Integra cardápio, compras e notas, preços/custos, produção/distribuição, sobras, planejamento e alertas com a Fase 2A. A referência visual aprovada permanece em preview/fase2b.html. A prévia funcional é construída por preview/build-rotina.py, usando registros fictícios e chamadas simuladas; não representa persistência nem autenticação produtivas.

## Evidências de execução
[CI 51968719713](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51968719713), commit 97c1cc2a104a1dbdd7cf7ab7015746bceff0f83c:
- 73/73 testes Node aprovados, sem falhas.
- Job navegador aprovado: regressão 2A, leitura de PNG/PDF textual/PDF digitalizado/DOCX/XLSX/CSV/TXT no Chromium, e rotina em quatro dimensões (360×800, 768×1024, 1024×768, 1440×900); nota FICT-123 importada como TXT e rascunho conferido. Estes ensaios não cobrem todos os formatos na rotina 2B, câmera física, todos os temas e toda a experiência real.
- Job banco isolado: RPC/RLS e lógica 2A aprovados; compras, produção, acesso por ponto e auditoria 2B aprovados (ROTINA_SQL_FICTICIA_OK). Recuperação de 15 vendas fictícias aprovada, não recuperação integral.
- Login real em duas sessões e concorrência: falhou. Apenas uma resposta de gravação foi aceita, mas a resposta perdedora não apresentou SQLSTATE 40001 esperado. Causa não determinada. A recuperação lógica completa foi pulada após a falha. Revogação real e restauração integral não estão comprovadas por essa execução.
- Auditor independente relatou 73/73 Node e rotina de navegador aprovada; a homologação de comprovantes na cópia ZIP não executou corretamente porque a pasta gerada não estava presente. Este relato não invalida o teste Chromium anterior nem comprova a leitura independente. A pasta é criada pelo script tests/scripts/gerar-comprovantes.py; o procedimento está em LEIA-ME-ATUALIZACAO.md. Em 26/12 foram gerados 60 arquivos sintéticos, compactados com a hierarquia esperada e verificada a integridade do ZIP. Nova execução independente ainda pendente.

## Pendências / gates
- Diagnosticar a resposta da concorrência real, comprovar revogação, recuperação completa e revisão de segurança, incluindo código/riscos das dependências, proteção de senhas conforme recursos disponíveis, privacidade, permissões e uploads.
- Homologar todos os fluxos 2B em navegador, incluindo OCR de cardápio/notas, divergências, duplicadas, histórico, notas pagas/pendentes, integração real e correções vinculadas, sobras, planejamento, perfis, armazenamento/limpeza de dados e desempenho. Não afirmar que tudo está pronto porque os testes existentes passaram.
- Homologar a PWA instalada, atualização do cache e teste de uso pela proprietária. Não exigir aplicativo autenticador: decisão já registrada. Não usar banco de produção para testes.
- Sem publicação, sem migração em produção, sem entrada de dados reais, sem Fase 3 antes de resolver os gates e receber autorização.
- Reversão: preservar main e backup verificado; alterações aditivas; sem exclusões destrutivas.

## Histórico da prévia visual (antes da aprovação)

**Status: aguardando aprovação visual, não implementada, não publicada.** 
Escopo: docs/PROMPT_CONCLUSAO_FASE_2.md e docs/REQUISITOS_CARDAPIO_CUSTOS_E_TRIBUTOS.md.
A prévia única e responsiva encontra-se em [preview/fase2b.html](../preview/fase2b.html). Dados e interações demonstrativos, sem banco de dados, sem upload real, sem login e sem efeitos financeiros. Nenhum custo ou serviço contratado. Conserva creme, vinho e verde, navegação e ação principal Fotografar ou enviar.

## Referência visual
- Painel diário, cardápio e preços/tamanhos, compra e revisão de nota fictícia.
- Produção, distribuição por três pontos, sobras e estado de liberação, indicadores e alertas.
- Não é estoque completo; não representa disponibilidade sanitariamente comprovada.
- Nenhuma funcionalidade da 2B é declarada homologada.

## Gate de implementação
Aprovação única da prévia visual pela proprietária; depois, dependências 2A homologadas e integração segura. Implementar somente o escopo aprovado e executar a fixture integral (refrigerante 12 latas, nota existente, compra paga/pendente, custo histórico, distribuição e transferência, perda, frango/arroz/costela, duas empresas). Validar regras sanitárias oficiais e com responsáveis e não liberar reaproveitamento automático. Validar RLS/Auth, testes de navegador, restauração, regressão e consistência por ponto antes de pedir autorização de publicação. Não aplicar produção nem adiantar as fases 3, 4 e 5.

## Resultado
Prévia criada; alterações 2B de banco, fluxos e persistência permanecem pendentes por determinação do prompt. 
