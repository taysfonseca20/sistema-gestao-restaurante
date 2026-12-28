# Cadastros integrados (28/12/2026)

- Código interno automático por empresa e tipo; código existente preservado. Identificador impresso no terminal opcional, diferente do código interno.
- Ponto, operadora, terminal e vale vinculados pelo ID do registro existente. Os campos de compatibilidade são derivados; renomeações não exigem preencher outros cadastros nem alteram o histórico importado. Vínculos ambíguos/ausentes permanecem a confirmar.
- Taxas e prazos reutilizam maquininha e modalidades; condição não inventa taxa ou prazo.
- A reimportação usa identificadores, sinaliza conflitos de identidade e preserva IDs/preços históricos. Produtos de apresentações distintas não são tratados como duplicados.
- Alterações confinadas ao cadastro da empresa corrente, sem migração ou dados fictícios na produção. A configuração de segurança, login e revisão otimista existentes continuam. Nenhum módulo financeiro pendente é liberado por esta entrega.
- Testes em dados fictícios via Node e navegador com API simulada. Estes testes não comprovam o isolamento real do Supabase, OCR ou segurança operacional das Fases 2A/2B.
