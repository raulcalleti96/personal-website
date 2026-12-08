// Empire_Life · share an account or an address book with another user, by e-mail.
// Only the account's OWNER can add or remove members. The caller's own login (JWT) proves who they
// are; the service role is used only to look the invited user up and to write the membership.
//
// POST { recurso?: "cuenta" | "agenda", accion: "anadir" | "quitar" | "quitarInvitacion", accountId: "<uuid>" (the id of the
// account or agenda), email?: "...", userId?: "<uuid>" }
// "anadir" with an e-mail that has no user yet leaves a pending invitation (life_invites): it is claimed
// when that person signs in with the same verified address.
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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

// What can be shared and in which tables it lives
const RECURSOS = {
  cuenta: { tabla: "life_accounts", miembros: "life_account_members", invitaciones: "life_invites", col: "account_id" },
  agenda: { tabla: "life_agendas", miembros: "life_agenda_members", invitaciones: "life_agenda_invites", col: "agenda_id" },
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const yo = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: u } = await yo.auth.getUser();
  if (!u?.user) return json({ error: "No autorizado" }, 401, origin);

  let cuerpo: { recurso?: string; accion?: string; accountId?: string; email?: string; userId?: string };
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: "El cuerpo debe ser JSON" }, 400, origin);
  }
  const rec = RECURSOS[(cuerpo.recurso === "agenda" ? "agenda" : "cuenta") as keyof typeof RECURSOS];
  if (!cuerpo.accountId || !UUID.test(cuerpo.accountId)) return json({ error: "Identificador no válido" }, 400, origin);

  // Is the caller the owner? (read with the caller's own rights: RLS only shows accounts they belong to)
  const { data: cuenta } = await yo.from(rec.tabla).select("id, owner_id").eq("id", cuerpo.accountId).maybeSingle();
  if (!cuenta || cuenta.owner_id !== u.user.id) return json({ error: "Solo quien lo creó puede compartirlo" }, 403, origin);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  if (cuerpo.accion === "anadir") {
    const email = String(cuerpo.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Escribe un correo válido" }, 400, origin);
    const { data: encontrado } = await admin.rpc("life_usuario_por_email", { p_email: email });
    const destino = Array.isArray(encontrado) ? encontrado[0] : null;
    if (!destino) {
      const { error } = await admin.from(rec.invitaciones).upsert({ [rec.col]: cuerpo.accountId, email, ...(rec === RECURSOS.cuenta ? { rol: "editor" } : {}) }, { onConflict: `${rec.col},email` });
      if (error) return json({ error: "No se pudo crear la invitación (¿están creadas las tablas?)" }, 500, origin);
      return json({ ok: true, pendiente: true, email }, 200, origin);
    }
    if (destino.id === u.user.id) return json({ error: "Ya eres miembro" }, 400, origin);
    const { error } = await admin
      .from(rec.miembros)
      .upsert({ [rec.col]: cuerpo.accountId, user_id: destino.id, rol: "editor", email: destino.email }, { onConflict: `${rec.col},user_id` });
    if (error) return json({ error: "No se pudo compartir" }, 500, origin);
    return json({ ok: true, email: destino.email }, 200, origin);
  }

  if (cuerpo.accion === "quitar") {
    if (!cuerpo.userId || !UUID.test(cuerpo.userId)) return json({ error: "Usuario no válido" }, 400, origin);
    if (cuerpo.userId === cuenta.owner_id) return json({ error: "No se puede quitar a quien lo creó" }, 400, origin);
    const { error } = await admin.from(rec.miembros).delete().eq(rec.col, cuerpo.accountId).eq("user_id", cuerpo.userId);
    if (error) return json({ error: "No se pudo quitar" }, 500, origin);
    return json({ ok: true }, 200, origin);
  }

  if (cuerpo.accion === "quitarInvitacion") {
    const email = String(cuerpo.email ?? "").trim().toLowerCase();
    const { error } = await admin.from(rec.invitaciones).delete().eq(rec.col, cuerpo.accountId).eq("email", email);
    if (error) return json({ error: "No se pudo quitar la invitación" }, 500, origin);
    return json({ ok: true }, 200, origin);
  }

  return json({ error: "Acción desconocida" }, 400, origin);
});
