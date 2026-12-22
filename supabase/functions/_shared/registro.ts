// Writes one line of activity (security_events). Never breaks the caller: errors are only logged.
// deno-lint-ignore no-explicit-any
export const registra = async (db: any, req: Request, tipo: string, ruta = "", origen = "", sitio = "") => {
  const h = req.headers;
  // cf-connecting-ip is set by the gateway; x-forwarded-for can be forged by the client
  const ip = (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 64);
  const { error } = await db.from("security_events").insert({
    tipo,
    ...(sitio && { sitio }),
    ruta: ruta.slice(0, 200),
    ip,
    pais: (h.get("cf-ipcountry") ?? "").slice(0, 2),
    agente: (h.get("user-agent") ?? "").slice(0, 300),
    origen: origen.slice(0, 200),
  });
  if (error) console.error("security_events insert failed", error.message);
  return ip;
};
