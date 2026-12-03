// Hub Luh Panda — configuração compartilhada
// Projeto Supabase próprio da Luciana: "HUB Luh Panda (pessoal)" (schema `hub`).
const HUB_SUPABASE_URL = "https://sryomnfebamtncpyfsdw.supabase.co";
const HUB_SUPABASE_ANON_KEY = "sb_publishable_yZv8kBpZpldwXTYbOyS0sQ_yp6jGr-V";
const HUB_ADMIN_EMAIL = "lucianapandolfo9@gmail.com";

// A casca offline precisa abrir mesmo quando o CDN não está disponível.
const hubClient = typeof supabase !== 'undefined'
  ? supabase.createClient(HUB_SUPABASE_URL, HUB_SUPABASE_ANON_KEY)
  : null;

