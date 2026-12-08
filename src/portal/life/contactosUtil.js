// Helpers of the contact book: a name, a mobile and postal addresses. Search, links and vCard (.vcf) import.

export const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const soloDigitos = (t) => String(t || "").replace(/\D/g, "");

export const iniciales = (nombre) => {
  const p = String(nombre || "?").trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || "?") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

export const direccionVacia = () => ({ id: "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), etiqueta: "Casa", calle: "", extra: "", cp: "", ciudad: "", provincia: "", pais: "" });

// Contacts saved before the book was simplified kept the mobile in `telefono`: read both shapes
export const normaliza = (c) => ({
  ...c,
  movil: c.movil ?? c.telefono ?? "",
  direcciones: Array.isArray(c.direcciones) ? c.direcciones : [],
});

// "Calle Mayor 1, 2ºB · 49001 Zamora (Zamora), España"
export const textoDireccion = (d) => {
  const linea1 = [d.calle, d.extra].filter(Boolean).join(", ");
  const ciudad = [d.cp, d.ciudad].filter(Boolean).join(" ");
  const provincia = d.provincia && d.provincia !== d.ciudad ? ` (${d.provincia})` : "";
  return [linea1, `${ciudad}${provincia}`.trim(), d.pais].filter(Boolean).join(" · ").replace(" · ", ", ").replace(/ · /g, ", ");
};

// Opens the address in a map (the user clicks it: nothing is sent before that)
export const enlaceMapa = (d) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.calle, d.cp, d.ciudad, d.provincia, d.pais].filter(Boolean).join(", "))}`;

// Search over name, mobile (digits only) and every part of every address
export const coincideBusqueda = (c, q) => {
  const t = sinTildes(q).trim();
  if (!t) return true;
  const n = normaliza(c);
  const pajar = sinTildes([n.nombre, ...n.direcciones.map((d) => [d.calle, d.extra, d.cp, d.ciudad, d.provincia, d.pais].join(" "))].join(" "));
  if (t.split(/\s+/).every((w) => pajar.includes(w))) return true;
  const d = soloDigitos(q);
  return d.length >= 3 && soloDigitos(n.movil).includes(d);
};

// WhatsApp wants the number with its country code: nine digits are taken as Spanish
export const enlaceWhatsapp = (tel) => {
  let d = soloDigitos(tel);
  if (!d) return null;
  if (d.length === 9) d = "34" + d;
  return `https://wa.me/${d}`;
};

// ── vCard: what an iPhone / Google / Outlook export gives (one file, many cards) ──────────
const desescapa = (t) => t.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");

const tiposDe = (clave) => (clave.match(/(?:TYPE=)?([A-Za-z,]+)/g) || []).join(",").toUpperCase();

export const parseVcf = (texto) => {
  const lineas = String(texto).replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out = [];
  let cur = null;
  for (const l of lineas) {
    if (/^BEGIN:VCARD/i.test(l)) {
      cur = { tels: [], direcciones: [] };
      continue;
    }
    if (/^END:VCARD/i.test(l)) {
      if (cur) {
        const nombre = cur.nombre || cur.nombreN || "";
        // the mobile if the card says which one it is, otherwise the first number
        const movil = (cur.tels.find((t) => /CELL|MOBILE|IPHONE/.test(t.tipos)) || cur.tels[0])?.valor || "";
        if (nombre) out.push({ nombre, movil, direcciones: cur.direcciones });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const i = l.indexOf(":");
    if (i < 0) continue;
    const clave = l.slice(0, i);
    const prop = clave.split(";")[0].replace(/^item\d+\./i, "").toUpperCase();
    const val = l.slice(i + 1).trim();
    if (!val) continue;
    if (prop === "FN") cur.nombre = desescapa(val);
    else if (prop === "N") {
      const [ape, nom] = val.split(";");
      cur.nombreN = desescapa(`${nom || ""} ${ape || ""}`.trim());
    } else if (prop === "TEL") cur.tels.push({ valor: val, tipos: tiposDe(clave.slice(clave.indexOf(";") + 1)) });
    else if (prop === "ADR") {
      // pobox ; extended ; street ; locality ; region ; postal code ; country
      const [, ext, calle, ciudad, provincia, cp, pais] = val.split(";").map((x) => desescapa(x.trim()));
      if (calle || ciudad || cp) {
        const tipos = tiposDe(clave.slice(clave.indexOf(";") + 1));
        cur.direcciones.push({
          id: "d" + Date.now().toString(36) + cur.direcciones.length,
          etiqueta: /HOME/.test(tipos) ? "Casa" : /WORK/.test(tipos) ? "Trabajo" : "Otra",
          calle: calle || "",
          extra: ext || "",
          cp: cp || "",
          ciudad: ciudad || "",
          provincia: provincia || "",
          pais: pais || "",
        });
      }
    }
  }
  return out;
};

const claveDuplicado = (c) => `${sinTildes(c.nombre).replace(/\s+/g, " ").trim()}|${soloDigitos(c.movil ?? c.telefono).slice(-9)}`;

// Merges imported cards into the book without duplicating (same name and mobile)
export const fusionaContactos = (existentes, nuevos) => {
  const vistos = new Set(existentes.map(claveDuplicado));
  const anadidos = [];
  nuevos.forEach((c, i) => {
    const k = claveDuplicado(c);
    if (vistos.has(k)) return;
    vistos.add(k);
    anadidos.push({ id: "k" + Date.now().toString(36) + i, creado: new Date().toISOString(), ...c });
  });
  return anadidos;
};
