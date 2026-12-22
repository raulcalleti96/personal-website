// Empire · security dashboard: runs the passive checks on the admin's own list of sites.
// Everything is read and written with the caller's login, so row-level security applies.
//
// POST { siteId?: "<uuid>" }  → { sites: [...] } with the fresh result of each site checked
// POST { informe: "<uuid>" }  → users, sessions and database of that site's own Supabase project
import { createClient } from "npm:@supabase/supabase-js@2";
import { revisa } from "./checks.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const INFORME = /^https:\/\/[a-z]{20}\.supabase\.co\/functions\/v1\/security-report$/;

// Asks the site's project for its summary with the key kept for it (only this function can read it)
const informe = async (siteId: string) => {
  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: r, error } = await db.from("security_reports").select("url, clave").eq("site_id", siteId).maybeSingle();
  if (error || !r || !INFORME.test(r.url)) return { configurado: false };
  try {
    const res = await fetch(r.url, { method: "POST", redirect: "manual", headers: { "x-security-key": r.clave }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { configurado: true, error: `El proyecto respondió ${res.status}` };
    return { configurado: true, datos: await res.json() };
  } catch {
    return { configurado: true, error: "El proyecto no responde" };
  }
};

const ALLOWED_ORIGINS = [
  "https://personal-website-89a20.web.app",
  "https://personal-website-89a20.firebaseapp.com",
  "https://raulnextech.com",
  "https://www.raulnextech.com",
  "https://rsnextech.com",
  "https://www.rsnextech.com",
  "http://localhost:3000",
];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const yo = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: u } = await yo.auth.getUser();
  if (!u?.user) return json({ error: "No autorizado" }, 401, origin);
  const { data: admin } = await yo.rpc("es_security_admin");
  if (admin !== true) return json({ error: "No autorizado" }, 403, origin);

  const { siteId, informe: de } = await req.json().catch(() => ({}));
  if (typeof de === "string") {
    // Only sites the caller can see (row-level security)
    const { data: s } = await yo.from("security_sites").select("id").eq("id", de).maybeSingle();
    if (!s) return json({ error: "No encontrado" }, 404, origin);
    return json(await informe(s.id), 200, origin);
  }
  let q = yo.from("security_sites").select("id, dominio, dominio_caduca").limit(20);
  if (typeof siteId === "string") q = q.eq("id", siteId);
  const { data: sites, error } = await q;
  if (error) return json({ error: "No se pudieron leer los sitios" }, 500, origin);

  const hechos = await Promise.all(
    sites.map(async (s) => {
      const fila = { ultimo: await revisa(s.dominio, s.dominio_caduca), revisado: new Date().toISOString() };
      const { error: e } = await yo.from("security_sites").update(fila).eq("id", s.id);
      return { id: s.id, ...fila, guardado: !e };
    }),
  );
  return json({ sites: hechos }, 200, origin);
});
