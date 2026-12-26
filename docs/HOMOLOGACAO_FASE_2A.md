# Fase 2A — candidato a homologação (26/12/2026)
**Não publicado.** Migração aditiva preparada; não aplicada ao Supabase de produção. A versão instalada permanece a Fase 1.

## Entregas
- Visão geral com os cadastros, pontos, vínculos de maquininhas, histórico importado separado de saldo, resumo financeiro confirmado.
- Fechamento por empresa, ponto e dia; vendas, descontos, taxas, Pix, dinheiro, crédito, débito, benefícios, despesas, quantidade de produtos e conferência de caixa.
- Histórico por ponto, consolidação apenas de concluídos, CSV, rascunho, reabertura auditada, revisão otimista.
- OCR local em português, com valores sujeitos a conferência; PDF, DOCX, XLSX, CSV, TXT; metadados e hash (a foto original não é enviada nem retida no banco). Não há consulta automática de tarifas na Fase 2A.
- RLS, vínculo e escopo de ponto, RPC transacional, acesso mínimo, sem credenciais administrativas no navegador. Login da Fase 1 preservado.

## Testes executados
59 testes automatizados Node (43 de regressão + 16 de fechamento) aprovados. OCR local Node com Tesseract 7 e modelo empacotado em português: leitura de relatório fictício em PNG, quatro valores exatos (180,00; 150,00; 60,00; 100,00). Nenhum dado real utilizado.
- Vendas R$ 1.780,00; taxas R$ 39,08; vendas líquidas R$ 1.740,92.
- Recebido R$ 637,70; a receber R$ 1.103,22.
- Despesas R$ 550,00; pagas R$ 320,00; pendentes R$ 230,00.
- Diferença física -R$ 5,00; resultado parcial R$ 303,42 (não é lucro líquido).

## Bloqueios de publicação
- Sem executável Chromium no ambiente local: faltam ensaio visual/funcional no navegador celular/tablet/desktop e OCR no navegador com CSP real.
- A migração SQL deve ser validada em banco de homologação isolado, inclusive testes de acesso cruzado, concorrência, transação e reabertura; não foi aplicada a produção.
- Fluxo longitudinal de caixa, contas a pagar/receber após o dia original, divisão das receitas, cardápio/sobras e estoque são fases seguintes, não estão homologados.
- É necessária aprovação da prévia pela proprietária antes de publicar ou migrar dados.
