// Empire · records visits and sign-in attempts of the public site. Open to anyone (it is called
// before signing in), so it only accepts a few fixed event types and limits how much can be written.
//
// POST { tipo: "visita" | "entrar_google" | "entrar_email" | "fallo_email" | "formulario", ruta?: "/...", origen?: "host" }
import { createClient } from "npm:@supabase/supabase-js@2";
import { registra } from "../_shared/registro.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// The own site's addresses. Other sites are accepted if they are in the watched list (security_sites).
const PROPIOS = ["personal-website-89a20.web.app", "personal-website-89a20.firebaseapp.com", "raulnextech.com", "rsnextech.com"];
const TIPOS = ["visita", "entrar_google", "entrar_email", "fallo_email", "formulario"];

let lista: { hasta: number; dominios: string[] } = { hasta: 0, dominios: [] };
const vigilados = async () => {
  if (Date.now() < lista.hasta) return lista.dominios;
  const { data, error } = await db.from("security_sites").select("dominio");
  if (!error) lista = { hasta: Date.now() + 5 * 60000, dominios: data.map((s: { dominio: string }) => s.dominio) };
  return lista.dominios;
};

// The site an Origin belongs to, or "" if it may not write
const sitioDe = async (origin: string | null) => {
  if (!origin?.startsWith("https://")) return "";
  const host = origin.slice(8).replace(/^www\./, "");
  if (PROPIOS.includes(host)) return "raulnextech.com";
  return (await vigilados()).includes(host) ? host : "";
};

const cuantos = async (desdeMin: number, columna: "ip" | "sitio", valor: string) => {
  const desde = new Date(Date.now() - desdeMin * 60000).toISOString();
  const { count } = await db.from("security_events").select("id", { count: "exact", head: true }).gte("ts", desde).eq(columna, valor);
  return count ?? 0;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const sitio = await sitioDe(origin);
  const cors: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
    ...(sitio && { "Access-Control-Allow-Origin": origin! }),
  };
  const fin = (status: number) => new Response(null, { status, headers: cors });
  if (req.method === "OPTIONS") return fin(204);
  if (req.method !== "POST" || !sitio) return fin(403);

  const { tipo, ruta, origen } = await req.json().catch(() => ({}));
  if (!TIPOS.includes(tipo)) return fin(400);

  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if ((ip && (await cuantos(10, "ip", ip)) >= 120) || (await cuantos(1440, "sitio", sitio)) >= 5000) return fin(429);

  await registra(db, req, tipo, typeof ruta === "string" ? ruta : "", typeof origen === "string" ? origen : "", sitio);
  return fin(204);
});
