// Configuração pública do projeto Supabase. Somente chave PUBLICÁVEL aqui (nunca a secreta).
// Preencher quando o projeto do restaurante estiver criado.
export const SUPABASE_URL = 'COLE_A_URL_DO_PROJETO';
export const SUPABASE_PUBLISHABLE_KEY = 'COLE_A_CHAVE_PUBLICAVEL';
export const configurado = () =>
  !SUPABASE_URL.startsWith('COLE_') && !SUPABASE_PUBLISHABLE_KEY.startsWith('COLE_');
