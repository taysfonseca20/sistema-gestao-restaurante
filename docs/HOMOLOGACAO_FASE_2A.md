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


## Atualização incremental — 26/12/2026

**Estado atual:** candidato corrigido em branch; prévia liberada somente para testes fictícios. Main e Supabase de produção permanecem inalterados. A lista histórica de pendências acima é complementada por esta atualização. Não se declara homologação integral nem publicação.

### Alterações e evidências
- Corrigida a fixture canônica por terminal, taxa e produto; cadastro de cozinha central/ponto de venda. Painel prioriza movimentação das unidades, com data/ponto, detalhe clicável, cadastros e histórico importado claramente não financeiro.
- Correção da importação do módulo OCR ESM (exportação default). Recursos OCR/PDF locais, sem API de terceiros. Leitura manual permanece disponível; a prévia HTML avulsa não executa OCR/PDF porque exige origem hospedada e CSP/workers.
- Proveniência da linha e hash por documento, bloqueio de repetição entre pontos no banco, preservação da fila de revisão entre unidades na atualização mais recente e aviso/confirmação de total impresso divergente. Não confundir valores iguais com duplicidade. Condições contratuais editáveis com origem e vigência, links de referência sem aplicação automática.
- [CI 51961394011](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51961394011): banco isolado aprovado; Chromium navegação ok, OCR inicialmente falhou. Não mascarado.
- [CI 51962018411](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51962018411): 62 testes Node aprovados; Chromium passou em 360×800, 768×1024, 1024×768, 1440×900, sem overflow verificado e navegação painel/fechamento. Leitura de quatro linhas / R$ 490,00 em PNG, PDF textual, PDF digitalizado e TXT, 15 linhas / R$ 1.780,00 em DOCX, XLSX e CSV. Hash idêntico e caso ilegível testados. Banco SQL/RLS/lint aprovado; backup do runner inicialmente falhou por pg_dump 16 vs servidor 17, corrigido na execução seguinte.
- [CI 51962312657](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51962312657), commit 101f72ab3d8d42d02216cf50850ec17170c3e586: ambos jobs aprovados. PostgreSQL/Supabase local descartável, migração aplicada, testes SQL, lint sem erros de schema. Backup/restauração **parcial** da tabela de vendas fictícias com pg_dump 17 dentro do container: apagadas e restauradas 15 vendas / 178000 centavos; marcador RECUPERACAO_VENDAS_FICTICIAS_OK. Não é recuperação integral de projeto/produção.
- [CI 51962578725](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51962578725), commit 6edba3ff620007b695a85e8a9b439bf2d35bb63b: revalidação aprovada no Chromium: 62 testes Node, quatro resoluções, todos os sete formatos anteriores, fila CSV com 15 sugestões preservada ao alternar Centro/Jardim/Centro e total divergente identificado. Job de banco: inicialização, RPC/RLS/lint e recuperação das vendas fictícias aprovados; etapa final de desligamento em curso no instante da verificação.

### Fixture canônica confirmada (R$)
| Ponto | Bruto | Taxas | Líquido | Recebido | A receber | Despesas | Custo vendido | Resultado parcial |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Centro | 700,00 |16,63|683,37|239,25|444,12|220,00|345,50|117,87|
| Jardim |680,00|16,31|663,69|199,05|464,64|195,00|346,00|122,69|
| Praça |400,00|6,14|393,86|199,40|194,46|135,00|196,00|62,86|
| Total |1.780,00|39,08|1.740,92|637,70|1.103,22|550,00|887,50|303,42|
Despesas pagas 320,00, pendentes 230,00; caixa esperado 600,00, contado 595,00, diferença -5,00. Resultado parcial não é lucro líquido. Dados exclusivamente fictícios.

### Segurança efetivamente testada
- Migração aditiva executada em Supabase local isolado; fixture com duas empresas, dono, operador, leitor, sem vínculo, acesso cruzado, e-mail não confirmado, sessão expirada/revogada e anon. RPC calcula no banco, valida revisionamento e transação; acesso direto por ID/vínculo, reabertura com auditoria e rejeição de repetição de linhas do mesmo documento. Testes usam claims de sessão simuladas no PostgreSQL real, não representam login real no navegador.
- RLS e privilégios mínimos, lint, metadados de produção consultados sem acessar registros reais. Advisor de produção: proteção automática de senha vazada desativada. Não foi contratado plano pago. OCR, arquivos e imagens processados localmente, previews em memória separados do ambiente real.
- Referências oficiais e limitações de tarifa/Pix em docs/REFERENCIAS_TARIFAS_FASE_2A.md.

### Ainda pendente antes de publicar/habilitar finanças reais
1. Verificar configuração efetiva de Auth/senhas e login real ponta a ponta em ambiente isolado, sessões em dois aparelhos (incluindo concorrência simultânea real), PWA instalada e atualização de cache. Ensaios Chromium headless não substituem câmera/galeria em dispositivo físico nem todos os temas/teclado/toque. Aprovação da prévia 2A não equivale a autorização de publicação.
2. Validar restauração completa e procedimento de backup do projeto antes de aplicar migração em produção; a recuperação seletiva isolada foi aprovada, não comprova recuperação integral, anexos nem banco produtivo.
3. Completar homologação de UI de revisão/duplicação, conflito, arquivo ilegível e diferentes fornecedores em todas as combinações da fixture; CI comprova apenas cenários executados. O OCR não é infalível; confirmação humana obrigatória. Não afirmar automatização exaustiva de taxa por operadora.
4. Confirmar auditoria de dependências e demais gates do documento de segurança; senha vazada (plano sem proteção nativa) é risco registrado. Revisar com contador tributos efetivamente aplicáveis. Não ativar imposto sobre meio de pagamento.
5. Receber autorização específica após critérios técnicos; validar backups, aplicar apenas migração aditiva, atualizar versão de cache PWA e testar dados existentes/login/atualização com a proprietária, sem solicitar senha.

### Reversão proposta (sem comandos destrutivos)
Antes da publicação guardar SHA anterior de main (46307d48162622278a9836f28e0b17f5a76935e3), registrar versão de cache, confirmar exportação/recuperação autorizada, e separar artefatos. Se houver falha bloquear publicação/uso financeiro e restaurar a interface anterior por commit de reversão com nova versão de cache; manter tabelas/migração aditivas e registros financeiros intactos. Não executar DROP nem rollback destrutivo; restaurar base somente com procedimento autorizado e validado. Reavaliar RLS antes de reabilitar. Main não alterada nesta entrega.

### Continuidade 2B
Ver docs/HOMOLOGACAO_FASE_2B.md. Prévia visual criada; aguardando a aprovação única prevista no prompt. Não codificar 2B antes da aprovação visual nem publicar antes de homologação e autorização. 

## Atualização da verificação durante a Fase 2B (26/12/2026)
[CI 51968719713](https://github.com/taysfonseca20/sistema-gestao-restaurante/actions/runs/51968719713): 73/73 Node; regressão 2A, Chromium com leitura dos sete formatos, SQL/RPC/RLS e recuperação das 15 vendas fictícias aprovados. A etapa de duas sessões reais e concorrência falhou no código de erro esperado (uma gravação aceita, outra sem SQLSTATE 40001); causa não determinada. A etapa de recuperação completa foi pulada. Login/revogação integral, recuperação integral e PWA em dispositivo físico permanecem pendentes. O aplicativo autenticador não é obrigatório por decisão da proprietária. A Fase 2B foi aprovada visualmente e implementada em branch separada; consulte sua homologação atualizada. Não publicar antes dos gates.

Para cópias ZIP, executar tests/scripts/gerar-comprovantes.py antes dos testes de navegador; os arquivos sintéticos não fazem parte do ZIP de código. Veja LEIA-ME-ATUALIZACAO.md.
