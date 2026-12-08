// Helpers of the contact book: search, birthdays, WhatsApp links and vCard (.vcf) import.
const MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const soloDigitos = (t) => String(t || "").replace(/\D/g, "");

export const iniciales = (nombre) => {
  const p = String(nombre || "?").trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || "?") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

// Search over name, company, phone (digits only), e-mail, group and notes
export const coincideBusqueda = (c, q) => {
  const t = sinTildes(q).trim();
  if (!t) return true;
  const pajar = sinTildes([c.nombre, c.empresa, c.email, c.grupo, c.notas].join(" "));
  if (t.split(/\s+/).every((w) => pajar.includes(w))) return true;
  const d = soloDigitos(q);
  return d.length >= 3 && soloDigitos(c.telefono).includes(d);
};

// WhatsApp wants the number with its country code: nine digits are taken as Spanish
export const enlaceWhatsapp = (tel) => {
  let d = soloDigitos(tel);
  if (!d) return null;
  if (d.length === 9) d = "34" + d;
  return `https://wa.me/${d}`;
};

// Birthday stored as "YYYY-MM-DD" (year known) or "--MM-DD" (year unknown)
export const partesCumple = (s) => {
  const m = /^(?:(\d{4})|-)-(\d{2})-(\d{2})$/.exec(s || "");
  return m ? { anio: m[1] ? Number(m[1]) : null, mes: Number(m[2]), dia: Number(m[3]) } : null;
};

// Next birthday on or after `hoy`: { dias, fecha, edad|null }
export const proximoCumple = (c, hoy) => {
  const p = partesCumple(c.cumple);
  if (!p) return null;
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  let f = new Date(inicio.getFullYear(), p.mes - 1, p.dia);
  if (f < inicio) f = new Date(inicio.getFullYear() + 1, p.mes - 1, p.dia);
  return { dias: Math.round((f - inicio) / 864e5), fecha: f, edad: p.anio ? f.getFullYear() - p.anio : null };
};

export const textoCumple = (s) => {
  const p = partesCumple(s);
  return p ? `${p.dia} ${MESES_C[p.mes - 1]}${p.anio ? " " + p.anio : ""}` : "";
};

// ── vCard: what an iPhone / Google / Outlook export gives (one file, many cards) ──────────
const desescapa = (t) => t.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");

const cumpleDeVcf = (v) => {
  const m = /^(?:(\d{4})-?(\d{2})-?(\d{2})|--(\d{2})-?(\d{2}))/.exec(v.trim());
  if (!m) return "";
  return m[1] ? `${m[1]}-${m[2]}-${m[3]}` : `--${m[4]}-${m[5]}`;
};

export const parseVcf = (texto) => {
  const lineas = String(texto).replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out = [];
  let cur = null;
  for (const l of lineas) {
    if (/^BEGIN:VCARD/i.test(l)) {
      cur = {};
      continue;
    }
    if (/^END:VCARD/i.test(l)) {
      if (cur) {
        const nombre = cur.nombre || cur.nombreN || cur.empresa || "";
        if (nombre) out.push({ nombre, telefono: cur.telefono || "", email: cur.email || "", empresa: cur.empresa || "", cumple: cur.cumple || "", notas: cur.notas || "" });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const i = l.indexOf(":");
    if (i < 0) continue;
    const prop = l.slice(0, i).split(";")[0].replace(/^item\d+\./i, "").toUpperCase();
    const val = l.slice(i + 1).trim();
    if (!val) continue;
    if (prop === "FN") cur.nombre = desescapa(val);
    else if (prop === "N") {
      const [ape, nom] = val.split(";");
      cur.nombreN = desescapa(`${nom || ""} ${ape || ""}`.trim());
    } else if (prop === "TEL" && !cur.telefono) cur.telefono = val;
    else if (prop === "EMAIL" && !cur.email) cur.email = val;
    else if (prop === "ORG") cur.empresa = desescapa(val.split(";").filter(Boolean).join(" · "));
    else if (prop === "BDAY") cur.cumple = cumpleDeVcf(val);
    else if (prop === "NOTE") cur.notas = desescapa(val);
  }
  return out;
};

const claveDuplicado = (c) => `${sinTildes(c.nombre).replace(/\s+/g, " ").trim()}|${soloDigitos(c.telefono).slice(-9)}`;

// Merges imported cards into the book without duplicating (same name and phone)
export const fusionaContactos = (existentes, nuevos) => {
  const vistos = new Set(existentes.map(claveDuplicado));
  const anadidos = [];
  nuevos.forEach((c, i) => {
    const k = claveDuplicado(c);
    if (vistos.has(k)) return;
    vistos.add(k);
    anadidos.push({ id: "k" + Date.now().toString(36) + i, grupo: "", favorito: false, cada: null, ultima: null, creado: new Date().toISOString(), ...c });
  });
  return anadidos;
};
