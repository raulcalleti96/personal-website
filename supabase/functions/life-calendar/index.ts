// Empire_Life calendar proxy.
// Google/Outlook iCal feeds do not allow browser requests (no CORS), so the page asks this function.
// It takes NO url from the caller: it reads the signed-in user's own links from life_calendar_sources
// (row-level security) and only fetches them from an allow-list of calendar hosts. It returns the raw
// .ics text; the page keeps just title, time and place.
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const ALLOWED_ORIGINS = [
  "https://personal-website-89a20.web.app",
  "https://personal-website-89a20.firebaseapp.com",
  "https://raulnextech.com",
  "https://www.raulnextech.com",
  "https://rsnextech.com",
  "https://www.rsnextech.com",
  "http://localhost:3000",
];
const ALLOWED_HOSTS = ["calendar.google.com", "outlook.office365.com", "outlook.live.com", "p01-caldav.icloud.com"];
const MAX_BYTES = 6 * 1024 * 1024;

function cors(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

const hostOk = (u: URL) => u.protocol === "https:" && (ALLOWED_HOSTS.includes(u.hostname) || u.hostname.endsWith(".icloud.com"));

async function bajar(url: string): Promise<{ ok: true; ics: string } | { ok: false; error: string }> {
  let u: URL;
  try {
    u = new URL(url.replace(/^webcal:/i, "https:"));
  } catch {
    return { ok: false, error: "Enlace no válido" };
  }
  if (!hostOk(u)) return { ok: false, error: "Ese servidor no está permitido" };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(u.toString(), { signal: ctl.signal, redirect: "follow" });
    if (!hostOk(new URL(r.url))) return { ok: false, error: "Redirección no permitida" };
    if (!r.ok) return { ok: false, error: `El calendario respondió ${r.status}` };
    const texto = await r.text();
    if (texto.length > MAX_BYTES) return { ok: false, error: "Calendario demasiado grande" };
    if (!texto.includes("BEGIN:VCALENDAR")) return { ok: false, error: "No parece un calendario iCal" };
    return { ok: true, ics: texto };
  } catch {
    return { ok: false, error: "No se pudo descargar" };
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: "No autorizado" }, 401, origin);

  const { data, error } = await sb.from("life_calendar_sources").select("sources").maybeSingle();
  if (error) return json({ error: "No se pudieron leer tus calendarios" }, 500, origin);
  const fuentes: { id: string; url: string }[] = Array.isArray(data?.sources) ? data.sources : [];

  const resultados = await Promise.all(
    fuentes.slice(0, 10).map(async (f) => ({ id: f.id, ...(await bajar(String(f.url || ""))) })),
  );
  return json({ fuentes: resultados }, 200, origin);
});
