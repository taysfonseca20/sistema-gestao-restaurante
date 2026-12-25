# Gestão Restaurante — requisitos consolidados e método de trabalho
Documento vivo • consolidação inicial • 25/12/2026

Registra decisões e requisitos identificados na conversa e no código existente, sem pretender reproduzir literalmente todos os prompts anteriores. A identidade comercial definitiva está pendente. O primeiro cliente previsto é o Mundo dos Sabores, gerido por Karine (Kakau), mas o produto é multiempresa: nenhum nome, marca, quantidade de unidades, condição comercial ou dado desse cliente pode ser fixado no código. Usar apenas empresa fictícia em testes e imagens.

## Método de aprovação por entrega
1. Delimitar uma etapa e seus resultados; conferir o repositório existente antes de propor mudanças.
2. Conversar sobre necessidades reais e registrar decisões e limites da etapa.
3. Criar referência visual própria para desktop/tablet e celular, aproveitando referências anteriores; validar navegação, textos, estados vazios, ações e aparência.
4. Após aprovação explícita do escopo e da imagem, produzir UM prompt técnico refinado, suficiente para implementar incrementalmente sem repetir contextos irrelevantes: objetivo, arquivos/contratos afetados, requisitos aprovados, regras de negócio, fluxos e interface, segurança, exceções, critérios de aceite testáveis, limites e preservação do existente. Aguardar comando de execução.
5. Implementar na branch de trabalho; testar, apresentar evidência, corrigir apenas o necessário e publicar somente após validar os critérios de aceite. Não introduzir custos pagos sem aprovação. Não repetir comandos desnecessariamente.

## Requisitos transversais acordados
- PWA responsiva, fácil de usar em celular/tablet, instalável onde suportado; pt-BR, BRL, data e fuso do negócio. Textos simples, ações evidentes, mínimo de digitação e telas obrigatórias.
- Cadastro de conta simplificado: nome, e-mail e senha, confirmação de e-mail; dados empresariais dentro do aplicativo, preenchidos ou importados no ritmo do usuário. Uso em mais dispositivos com sessão e autorização próprias.
- Multiempresa: cada estabelecimento tem dados, identidade visual, membros e permissões; unidades/pontos, máquinas e vendas parametrizáveis. Permissões e separação verificadas no banco, não só no frontend. Não expor dados em código, logs ou caches.
- Identidade profissional, própria e personalizável: temas neutros e femininos, logo do estabelecimento, sugestão de paleta da logo com contraste adequado e ajuste manual. Nenhum nome, logo ou cor fixa de cliente.
- Segurança prioritária: políticas por empresa e perfil (RLS e autenticação), credenciais secretas apenas no servidor, autenticação por e-mail confirmado e senha (sem aplicativo autenticador obrigatório, decisão de 25/12/2026), política de senhas e sessões no servidor, prevenção de acesso cruzado e vulnerabilidades, importação validada, registro de alterações, backups/recuperação, monitoramento, auditoria e proteção da privacidade. Validar ameaças e testes; nunca garantir segurança absoluta. Evitar dados financeiros em localStorage, arquivos públicos ou cache do PWA. Sem dados reais antes da homologação.
- Autonomia: importação de DOCX, XLSX, PDF, CSV e imagens conforme suporte real, preenchimento automático, leitura local quando possível, prévia de alterações, sinalização de dados faltantes/ambíguos, confirmação de conflitos/duplicidades. Usar exatamente o valor legível do documento; não presumir campos ou valores ausentes. OCR de foto e PDF digitalizado é requisito a desenvolver/testar, não capacidade já validada. Preservar origem dos registros com política de retenção e segurança; não usar dados de cliente para treinar outro sistema.
- Manter dados anteriores, respeitar correções do usuário, evitar duplicações, sobrescritas silenciosas e relatórios inventados. Valores em BRL com centavos inteiros ou decimal exato. Distinguir dados fictícios, importados pendentes, confirmados e lançamentos reais; somente confirmados entram no financeiro.

## Escopo da primeira fase, por ordem
### 1. Cadastro e diagnóstico (etapa em definição visual)
Dados da empresa, nome/razão social, CNPJ se houver, contato, regime e calendário conforme necessidade, pontos de venda, produtos e serviços, preços e custos de produção, fornecedores, contas, tipos de pagamento, operadoras/maquininhas, funções por maquininha, benefícios, taxas, prazos, logo e tema. Não exigir todos os dados no primeiro acesso. Não assumir CNPJ obrigatório para todo usuário sem decidir o fluxo. O restaurante inicial tem três pontos, mas qualquer empresa pode criar a quantidade necessária.

Automação: upload de um ou vários documentos e logo, reconhecer campos e tabelas, mostrar proposta de preenchimento com origem, distinguir conflitos e lacunas, permitir revisão onde necessário, aplicar só ao estabelecimento selecionado, não sobrescrever sem confirmação; salvar e retomar. Sem exigir copiar dados já disponíveis. Importar histórico financeiro como rascunho, nunca contabilizar sem validação. Diagnóstico: custo, preço, margem, taxas e limitações; não afirmar lucro líquido quando faltarem despesas gerais, tributos, rateios etc.; indicar dados faltantes e o que revisar para avaliar preço alto/baixo, sem confundir preço sugerido com preço real.

**Proposta para revisão visual (não aprovada):** primeira tela pós-login com ação principal "Importar documentos", secundária "Preencher manualmente", resumo de progresso do cadastro e diagnóstico em estado inicial; menu Início, Cadastros, Importar, Diagnóstico, Configurações. Sem números financeiros inventados. Marca provisória "Gestão Restaurante". A identidade e os detalhes da tela serão validados com Tays antes do prompt de implementação.

### 2. Fechamento diário por ponto (a detalhar e aprovar)
Ponto/unidade escolhido antes do lançamento, data, vendas e despesas do ponto, dinheiro, Pix, crédito, débito, alimentação, refeição, ValeCard, Vale Shopping e outros benefícios cadastráveis; operadora, equipamento específico, modalidades aceitas por cada aparelho, quantidades e produtos conforme decisão. Foto do relatório da maquininha e comprovante de compra, leitura discriminada dos valores, dados exibidos na origem e confirmação quando necessário. Histórico e relatório separado por ponto; total consolidado somente ao final, sem duplicação de vendas entre fontes. Diferenciar bruto, taxas, líquido, a receber e ingresso efetivo no caixa. Taxas: cadastrar operadora, modalidade e condições reais do contrato; pesquisa de referência em fonte oficial com data/condições e validação do usuário, não substituir automaticamente dados contratuais. Permitir taxa e benefício específicos em cada maquininha. Não misturar benefícios distintos.

### 3. Fluxo de caixa (a detalhar e aprovar)
Saldo inicial, entradas e saídas efetivamente pagas/recebidas, transações conciliadas, previsão distinta do realizado, contas/caixas e ponto, saldo por período por ponto e consolidado. Despesas/custos de produção e despesas gerais identificáveis. Não confundir faturamento com caixa nem contar duas vezes lançamento e recebimento da maquininha.

### 4. Contas a pagar e receber (a detalhar e aprovar)
Fornecedor/cliente/origem, ponto, categoria, valor, vencimento, condição, parcelas quando cabível, status, pagamento/recebimento, juros/taxas, comprovantes, agenda e conciliação com fluxo de caixa. Não criar baixa automática duplicada.

### 5. Divisão das receitas e consolidação (a detalhar e aprovar)
Receita, despesas, taxas, margem e resultado por ponto e total do negócio; relatórios e filtros por período e ponto, detalhamento das origens. Separar despesas diretas e compartilhadas; só ratear com regra clara aprovada, sem atribuir despesas por suposição. Não tratar transferências internas como receita adicional.

**Fora desta fase:** estoque e demais expansões, integração automática com bancos/adquirentes não aprovada, sistemas de pagamento e serviços pagos. Nenhuma cobrança ou dado real durante homologação.

## Estado técnico na data deste documento
- Branch fase-1-cadastro-seguro, commit d063ce67015272f79284d2adc874f1cdef203ba8. Main permanece na versão anteriormente publicada.
- 17 arquivos da atualização inicial sincronizados no GitHub. 35 testes Node aprovados. Preparados frontend responsivo, cadastro/diagnóstico simplificado, importação estruturada local e migração Supabase (isolamento, MFA, revisão). Não se presume que funcionalidades estejam aprovadas nem testadas ponta a ponta.
- Extração do PDF fictício de maquininhas retornou 13 condições. Tabelas dos arquivos fictícios analisadas; importação DOCX/XLSX e logo no navegador ainda precisam de teste real. Fotos/OCR e demais módulos não implementados.
- Migração ainda não aplicada em produção; autenticação real, proteção do banco, PWA, concorrência, responsividade e implementação integral precisam de homologação. Preservar dados históricos e versão publicada.
- Próxima decisão: aprovar experiência de cadastro inicial, com referência visual e fluxo definidos antes de gerar prompt técnico final.

- 25/12/2026: por solicitação da proprietária, retirar o desafio obrigatório de aplicativo autenticador do login e do banco; manter e-mail confirmado, sessão válida, RLS, revisão e auditoria.
