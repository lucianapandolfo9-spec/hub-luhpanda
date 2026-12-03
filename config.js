// Hub Luh Panda — configuração compartilhada
// Projeto Supabase próprio da Luciana: "HUB Luh Panda (pessoal)" (schema `hub`).
const HUB_SUPABASE_URL = "https://sryomnfebamtncpyfsdw.supabase.co";
const HUB_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNyeW9tbmZlYmFtdG5jcHlmc2R3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyODM0ODQsImV4cCI6MjEwODg1OTQ4NH0.hJ_HGwBm3sTXiHLqO1yTijISDZPcl2VR24KQAAfYQ7w";
const HUB_ADMIN_EMAIL = "lucianapandolfo9@gmail.com";

// A casca offline precisa abrir mesmo quando o CDN não está disponível.
const hubClient = typeof supabase !== 'undefined'
  ? supabase.createClient(HUB_SUPABASE_URL, HUB_SUPABASE_ANON_KEY)
  : null;

