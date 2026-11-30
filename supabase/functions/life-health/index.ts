// Empire_Life · Salud: receives the daily numbers sent by an iPhone Shortcut.
// Called without a Supabase login (the Shortcut has none), so it is deployed with --no-verify-jwt and
// authenticates itself: header `x-life-token` must hash (SHA-256) to the one stored for a user.
//
// POST body (JSON, every field optional): { "fecha": "2026-12-01", "pasos": 8423, "sueno_horas": 7.4, "peso_kg": 82.3 }
// `fecha` defaults to today in Madrid. Only the fields that are sent are changed.
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

const hoyMadrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date()); // YYYY-MM-DD

// Shortcuts may send numbers as text with a comma ("82,3") or with a unit; keep it forgiving.
const numero = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Usa POST" }, 405);

  const token = (req.headers.get("x-life-token") ?? "").trim();
  if (token.length < 32) return json({ error: "Token no válido" }, 401);
  const { data: fila } = await admin.from("life_health_tokens").select("user_id").eq("token_hash", await sha256Hex(token)).maybeSingle();
  if (!fila) return json({ error: "Token no válido" }, 401);

  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: "El cuerpo debe ser JSON" }, 400);
  }

  const fecha = typeof cuerpo.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cuerpo.fecha) ? cuerpo.fecha : hoyMadrid();
  const fila2: Record<string, unknown> = { user_id: fila.user_id, fecha, updated_at: new Date().toISOString() };

  const pasos = numero(cuerpo.pasos);
  const sueno = numero(cuerpo.sueno_horas);
  const peso = numero(cuerpo.peso_kg);
  if (pasos !== null) {
    if (pasos < 0 || pasos > 150000) return json({ error: "pasos fuera de rango" }, 400);
    fila2.pasos = Math.round(pasos);
  }
  if (sueno !== null) {
    if (sueno < 0 || sueno > 24) return json({ error: "sueno_horas fuera de rango" }, 400);
    fila2.sueno_horas = Math.round(sueno * 100) / 100;
  }
  if (peso !== null) {
    if (peso < 20 || peso > 400) return json({ error: "peso_kg fuera de rango" }, 400);
    fila2.peso_kg = Math.round(peso * 100) / 100;
  }
  if (pasos === null && sueno === null && peso === null) return json({ error: "No llegó ningún dato (pasos, sueno_horas o peso_kg)" }, 400);

  const { error } = await admin.from("life_health_days").upsert(fila2, { onConflict: "user_id,fecha" });
  if (error) return json({ error: "No se pudo guardar" }, 500);
  return json({ ok: true, fecha, guardado: { pasos: fila2.pasos ?? null, sueno_horas: fila2.sueno_horas ?? null, peso_kg: fila2.peso_kg ?? null } });
});
