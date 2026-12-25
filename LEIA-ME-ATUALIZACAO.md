# Gestão Restaurante — atualização candidata 0.2.0

> Registro histórico da versão candidata 0.2.0, não instruções atuais. Em 25/12/2026 (versão 20261225-4), a obrigatoriedade de TOTP foi removida do aplicativo e do banco; a confirmação de e-mail, as permissões e o isolamento continuam.

**Não publicar nem alimentar com dados reais antes dos testes de integração.**
Base remota inspecionada: main, commit da905462368d929fbfd58422ab0993d0b000f934.
Este arquivo ZIP é uma atualização incremental, não um repositório autônomo. Preserve todos os demais arquivos da base original.
## O que foi preparado
- Interface responsiva, PWA, cadastro por empresa, cores neutras/femininas e identidade visual do estabelecimento.
- Autenticação por e-mail/senha, confirmação de e-mail, verificação TOTP obrigatória (MFA), sessão por aba; o serviço usa uma chave publicável, nunca segredo de serviço.
- Cadastros com revisão de concorrência e isolamento por empresa no Supabase; histórico de revisão em esquema privado. Migração aditiva preparada mas **não aplicada**.
- Importação local de DOCX/XLSX/CSV/TXT e PDF textual de formatos reconhecidos; PNG/JPEG de até 250 KB para logo/paleta. Prévia e confirmação; sem dados enviados a modelo de IA. Não é leitor universal, ainda não oferece OCR de fotos ou scans. Histórico importado fica pendente, não contabilizado.
- Cadastro de pontos, produtos, operadoras, benefícios, equipamentos, fornecedores, contas, taxas e setores. Diagnóstico simplificado de margem antes de despesas gerais e taxas.
- Fechamento diário, fluxo de caixa, contas a pagar/receber e divisão de receitas: próximos módulos, não implementados.
## Próximos passos de publicação
1. Autorizar gravação de conteúdo no GitHub especificamente para taysfonseca20/sistema-gestao-restaurante.
2. Criar branch de trabalho a partir do HEAD atual e verificar divergências em relação ao commit-base acima. Aplicar **somente** os arquivos deste ZIP.
3. Testar em ambiente de homologação com conta fictícia e MFA real; validar a configuração de redirecionamentos de e-mail, expiração/revogação, controle de permissões, isolamento de duas empresas, arquivo malformado, importação, alterações em dois dispositivos, acessibilidade e PWA. Não usar informações financeiras reais.
4. Executar a migração em ambiente de homologação e validar RLS com perfis reais de teste, concorrência e auditoria. Só depois planejar a aplicação em produção na mesma janela de publicação do frontend, pois MFA se torna obrigatório. Não remover cadastros locais históricos; migração/importação deles só com consentimento e empresa identificada.
5. Publicar após validação, confirmar deploy do GitHub Pages e realizar teste final no celular/tablet. Configure política de senha e proteção contra senhas vazadas no Supabase quando suportado; a verificação de 12 caracteres no cliente, sozinha, não é política do servidor. Configurar backups, monitoramento, política de privacidade e procedimentos de recuperação antes de dados reais.
## Testes nesta etapa
- 35 testes Node aprovados; checagem de sintaxe dos módulos.
- Estruturas de tabelas extraídas dos arquivos fictícios: 11 campos empresariais, 2 pontos, 10 produtos, 3 operadoras, 4 benefícios, 3 máquinas, 3 fornecedores, 3 contas e 2 setores; 4 vendas para preparação. Conflito de preço P02: R$ 22,00 → R$ 23,00.
- Extração direta do arquivo PDF fictício: 13 condições de recebimento identificadas.
- **Ainda não testado:** fluxo completo em navegador, importação DOCX/XLSX com DOM de navegador, logo no navegador, autenticação real, implantação, isolamento real do banco. Ambiente local não disponibilizou executável Chromium funcional.
- Nenhum arquivo de dados fictícios ou reais está incluído no código, e nenhuma mudança foi executada no banco de produção.
## Dependências
PDF.js 5.6.205 (Apache-2.0, build legacy), distribuído localmente em vendor/pdfjs; não usa CDN. Consulte LICENSE e VERSION.txt.
