// Passive checks: only what any visitor can see (HTTPS answer, headers, DNS, public registries).
export type Estado = "ok" | "aviso" | "mal" | "sindatos";
export type Check = { id: string; estado: Estado; valor: string };

const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
export const hostValido = (h: string) => HOST.test(h) && !/\.(local|localhost|internal|test|lan|home)$/.test(h);

const UA = { "User-Agent": "empire-security-check/1.0" };
const pide = (url: string, ms = 10000) => fetch(url, { redirect: "manual", headers: UA, signal: AbortSignal.timeout(ms) });
const dia = (d: Date) => d.toISOString().slice(0, 10);
const diasHasta = (d: Date) => Math.floor((d.getTime() - Date.now()) / 86400000);

const dns = async (name: string, type: string): Promise<string[] | null> => {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    if (j.Status !== 0 && j.Status !== 3) return null;
    const num = { A: 1, MX: 15, TXT: 16 }[type as "A" | "MX" | "TXT"];
    return (j.Answer ?? []).filter((a: { type: number }) => a.type === num).map((a: { data: string }) => a.data.replace(/" "/g, "").replace(/^"|"$/g, ""));
  } catch {
    return null;
  }
};

// The icon the page declares (first <link rel="…icon…">), else /favicon.ico
export const icono = (html: string, url: string) => {
  const link = html.match(/<link\b[^>]*rel=["'][^"']*icon[^"']*["'][^>]*>/i)?.[0];
  const href = link?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  try {
    const u = new URL(href ?? "/favicon.ico", url);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
};

// Follows redirects by hand so that every hop is a public host name over HTTPS
const visita = async (host: string) => {
  let url = `https://${host}/`;
  for (let i = 0; i < 5; i++) {
    const r = await pide(url);
    const loc = r.headers.get("location");
    if (r.status < 300 || r.status >= 400 || !loc) return { r, url };
    const next = new URL(loc, url);
    if (next.protocol !== "https:" || next.port || !hostValido(next.hostname)) return { r, url };
    await r.body?.cancel();
    url = next.href;
  }
  throw new Error("Demasiadas redirecciones");
};

const redirigeHttp = async (host: string): Promise<Check> => {
  try {
    const r = await pide(`http://${host}/`, 8000);
    await r.body?.cancel();
    const ok = r.status >= 300 && r.status < 400 && (r.headers.get("location") ?? "").startsWith("https://");
    return { id: "redirige", estado: ok ? "ok" : r.status < 300 ? "mal" : "aviso", valor: ok ? "Sí" : `Responde ${r.status} sin pasar a HTTPS` };
  } catch {
    return { id: "redirige", estado: "sindatos", valor: "No responde en HTTP" };
  }
};

const cabeceras = (h: Headers): Check[] => {
  const csp = h.get("content-security-policy") ?? "";
  const una = (id: string, ok: boolean): Check => ({ id, estado: ok ? "ok" : "aviso", valor: ok ? "Sí" : "Falta" });
  return [
    una("hsts", /max-age=[1-9]/.test(h.get("strict-transport-security") ?? "")),
    una("csp", Boolean(csp)),
    una("frame", Boolean(h.get("x-frame-options")) || csp.includes("frame-ancestors")),
    una("nosniff", (h.get("x-content-type-options") ?? "").toLowerCase().includes("nosniff")),
    una("referrer", Boolean(h.get("referrer-policy"))),
    una("permisos", Boolean(h.get("permissions-policy"))),
  ];
};

// Expiry of the newest certificate in the public transparency logs (the runtime cannot read the served one)
const certificado = async (host: string): Promise<Check> => {
  try {
    const r = await fetch(`https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(host)}&match_wildcards=true&expand=dns_names`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const fines = (await r.json()).map((c: { not_after: string }) => Date.parse(c.not_after)).filter(Number.isFinite);
    if (!fines.length) throw new Error("vacío");
    const fin = new Date(Math.max(...fines));
    const d = diasHasta(fin);
    return { id: "certificado", estado: d < 0 ? "sindatos" : d < 14 ? "aviso" : "ok", valor: d < 0 ? "Válido, fecha sin datos" : `Válido · último emitido hasta ${dia(fin)}` };
  } catch {
    return { id: "certificado", estado: "ok", valor: "Válido hoy (fecha sin datos)" };
  }
};

const caducidad = async (dominio: string, manual: string | null): Promise<Check> => {
  let fin: Date | null = manual ? new Date(manual) : null;
  if (!fin) {
    try {
      const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(dominio)}`, { signal: AbortSignal.timeout(8000) });
      if (r.ok) {
        const e = (await r.json()).events?.find((x: { eventAction: string }) => x.eventAction === "expiration");
        if (e) fin = new Date(e.eventDate);
      } else await r.body?.cancel();
    } catch {
      /* no data */
    }
  }
  if (!fin || Number.isNaN(fin.getTime())) return { id: "dominio", estado: "sindatos", valor: "El registro no da la fecha: ponla a mano" };
  const d = diasHasta(fin);
  return { id: "dominio", estado: d < 30 ? "mal" : d < 60 ? "aviso" : "ok", valor: d < 0 ? `Caducado el ${dia(fin)}` : `Hasta ${dia(fin)}` };
};

const correo = async (dominio: string): Promise<Check[]> => {
  const [txt, dmarc] = await Promise.all([dns(dominio, "TXT"), dns(`_dmarc.${dominio}`, "TXT")]);
  const spf = txt?.find((t) => t.toLowerCase().startsWith("v=spf1"));
  const reg = dmarc?.find((t) => t.toLowerCase().startsWith("v=dmarc1"));
  const politica = reg?.match(/;\s*p=(\w+)/i)?.[1]?.toLowerCase();
  return [
    txt === null
      ? { id: "spf", estado: "sindatos", valor: "No se pudo consultar" }
      : { id: "spf", estado: !spf ? "mal" : spf.includes("+all") ? "mal" : "ok", valor: !spf ? "No existe" : spf.includes("+all") ? "Permite a cualquiera (+all)" : "Sí" },
    dmarc === null
      ? { id: "dmarc", estado: "sindatos", valor: "No se pudo consultar" }
      : { id: "dmarc", estado: !reg ? "mal" : politica === "none" ? "aviso" : "ok", valor: !reg ? "No existe" : politica === "none" ? "Solo vigila (p=none)" : `p=${politica}` },
  ];
};

export const revisa = async (host: string, manual: string | null = null): Promise<{ checks: Check[]; icono: string }> => {
  if (!hostValido(host)) return { checks: [{ id: "disponible", estado: "mal", valor: "Dominio no válido" }], icono: "" };
  const base = host.replace(/^www\./, "");
  const principal = base.split(".").length === 2;
  const deDominio = principal ? Promise.all([caducidad(base, manual), correo(base)]).then(([c, m]) => [c, ...m]) : Promise.resolve([] as Check[]);

  const ips = await dns(host, "A");
  if (ips && !ips.length) return { checks: [{ id: "disponible", estado: "mal", valor: "El nombre no existe en DNS" }, ...(await deDominio)], icono: "" };
  let favicon = "";

  const web: Check[] = [];
  try {
    const t = Date.now();
    const { r, url } = await visita(host);
    const ms = Date.now() - t;
    favicon = icono((await r.text().catch(() => "")).slice(0, 200000), url);
    web.push({ id: "disponible", estado: r.status < 400 ? "ok" : "mal", valor: `${r.status} · ${ms} ms` });
    web.push(await certificado(host), await redirigeHttp(host), ...cabeceras(r.headers));
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    web.push({ id: "disponible", estado: "mal", valor: /certificate|tls|ssl/i.test(msg) ? "Certificado no válido" : "No responde" });
  }
  return { checks: [...web, ...(await deDominio)], icono: favicon };
};
