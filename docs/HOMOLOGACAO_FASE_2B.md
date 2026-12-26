# Fase 2B — prévia visual (26/12/2026)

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
