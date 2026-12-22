// Empire · records visits and sign-in attempts of the public site. Open to anyone (it is called
// before signing in), so it only accepts a few fixed event types and limits how much can be written.
//
// POST { tipo: "visita" | "entrar_google" | "entrar_email" | "fallo_email", ruta?: "/...", origen?: "host" }
import { createClient } from "npm:@supabase/supabase-js@2";
import { registra } from "../_shared/registro.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const ALLOWED_ORIGINS = [
  "https://personal-website-89a20.web.app",
  "https://personal-website-89a20.firebaseapp.com",
  "https://raulnextech.com",
  "https://www.raulnextech.com",
  "https://rsnextech.com",
  "https://www.rsnextech.com",
];
const TIPOS = ["visita", "entrar_google", "entrar_email", "fallo_email"];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});

const cuantos = async (desdeMin: number, ip?: string) => {
  let q = db.from("security_events").select("id", { count: "exact", head: true }).gte("ts", new Date(Date.now() - desdeMin * 60000).toISOString());
  if (ip) q = q.eq("ip", ip);
  return (await q).count ?? 0;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const fin = (status: number) => new Response(null, { status, headers: cors(origin) });
  if (req.method === "OPTIONS") return fin(204);
  if (req.method !== "POST" || !origin || !ALLOWED_ORIGINS.includes(origin)) return fin(403);

  const { tipo, ruta, origen } = await req.json().catch(() => ({}));
  if (!TIPOS.includes(tipo)) return fin(400);

  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if ((ip && (await cuantos(10, ip)) >= 60) || (await cuantos(1440)) >= 5000) return fin(429);

  await registra(db, req, tipo, typeof ruta === "string" ? ruta : "", typeof origen === "string" ? origen : "");
  return fin(204);
});
