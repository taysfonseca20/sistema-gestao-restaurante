// Configuração pública do projeto Supabase. Somente chave PUBLICÁVEL aqui (nunca a secreta).
export const SUPABASE_URL = 'https://chelmxnviatuagfteupb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_EI-Thw4A_pFHjyASnR_6gQ_kNzv9c8Y';
export const configurado = () =>
  !SUPABASE_URL.startsWith('COLE_') && !SUPABASE_PUBLISHABLE_KEY.startsWith('COLE_');
