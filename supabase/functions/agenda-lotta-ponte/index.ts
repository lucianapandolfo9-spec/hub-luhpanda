// agenda-lotta-ponte — ponte da agenda Google "Lotta" para o Centro Operacional Lotta (bi-lotta).
// Decisão da Luciana em 23/11/2026 (Obvision/Lotta/Dev/07): o Centro usa a autorização do Google
// que a Hub já tem (GOOGLE_CALENDAR_*), em vez de ter OAuth próprio.
//
// Segurança:
// - Só aceita quem manda a senha da ponte no header x-ponte-secret. A senha vive só no .env da VPS
//   do Centro; aqui fica apenas o sha256 dela (comparação em tempo constante).
// - Só toca a agenda "Lotta" (ID fixo). Nenhuma outra agenda da conta é alcançável.
// - Só os caminhos /events e /events/{id}, com GET/POST/PATCH/DELETE e parâmetros conhecidos.
// - verify_jwt = false porque a autenticação é a senha da ponte (o Centro não tem JWT da Hub).

const PONTE_SECRET_SHA256 = "07969d7689efddc57ee0d3dfe4850c5ea6265a0ee9a7a3181040ef2807d22d36";
const LOTTA_CALENDAR_ID = "361d900f848f9b0b7d473551823be7fe8211623f0802edaf99da13aee231f501@group.calendar.google.com";
const QUERY_PERMITIDA = new Set(["sendUpdates", "conferenceDataVersion", "timeMin", "timeMax", "singleEvents", "orderBy", "maxResults", "pageToken", "showDeleted"]);
const METODOS = new Set(["GET", "POST", "PATCH", "DELETE"]);

const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CALENDAR_CLIENT_ID");
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CALENDAR_CLIENT_SECRET");
const GOOGLE_REFRESH_TOKEN = Deno.env.get("GOOGLE_CALENDAR_REFRESH_TOKEN");

function responder(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
}

async function sha256Hex(texto: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

let cacheToken: { token: string; expiraEm: number } | null = null;

async function accessToken() {
  if (cacheToken && Date.now() < cacheToken.expiraEm) return cacheToken.token;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID!, client_secret: GOOGLE_CLIENT_SECRET!, refresh_token: GOOGLE_REFRESH_TOKEN!, grant_type: "refresh_token" }),
  });
  const j = await r.json().catch(() => null) as { access_token?: string; expires_in?: number; error?: string } | null;
  if (!r.ok || !j?.access_token) throw new Error(`token_google_${j?.error ?? r.status}`);
  cacheToken = { token: j.access_token, expiraEm: Date.now() + (Number(j.expires_in ?? 3000) - 120) * 1000 };
  return j.access_token;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return responder({ erro: "método não permitido" }, 405);
  const segredo = req.headers.get("x-ponte-secret") ?? "";
  if (!segredo || !iguais(await sha256Hex(segredo), PONTE_SECRET_SHA256)) return responder({ erro: "não autorizado" }, 401);
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) return responder({ erro: "Google Agenda da Hub não conectada" }, 503);

  let entrada: { method?: string; path?: string; query?: Record<string, string>; body?: unknown };
  try { entrada = await req.json(); } catch { return responder({ erro: "corpo inválido" }, 400); }
  const metodo = String(entrada.method ?? "").toUpperCase();
  const caminho = String(entrada.path ?? "");
  if (!METODOS.has(metodo)) return responder({ erro: "método do Google não permitido" }, 400);
  if (!/^\/events(\/[A-Za-z0-9_-]{1,1024})?$/.test(caminho)) return responder({ erro: "caminho não permitido" }, 400);
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(LOTTA_CALENDAR_ID)}${caminho}`);
  for (const [chave, valor] of Object.entries(entrada.query ?? {})) {
    if (!QUERY_PERMITIDA.has(chave)) return responder({ erro: `parâmetro não permitido: ${chave}` }, 400);
    url.searchParams.set(chave, String(valor));
  }

  try {
    const token = await accessToken();
    const r = await fetch(url, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(entrada.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: entrada.body !== undefined && metodo !== "GET" && metodo !== "DELETE" ? JSON.stringify(entrada.body) : undefined,
    });
    const texto = await r.text();
    let corpo: unknown = null;
    try { corpo = texto ? JSON.parse(texto) : null; } catch { corpo = null; }
    return responder({ status: r.status, body: corpo });
  } catch (erro) {
    return responder({ erro: erro instanceof Error ? erro.message : "falha ao falar com o Google" }, 502);
  }
});
