// Reads the Revolut annual statement (CSV, Spanish) and keeps the "Cuenta personal (EUR)" movements.
// Pure functions: nothing here touches the network or the page.

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12 };

// CSV with quoted fields and "" escapes
export const parseCsv = (texto) => {
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  const t = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
};

const fechaIso = (s) => {
  const m = /^(\d{1,2}) ([a-zñ]+)\.? (\d{4})$/i.exec(s.trim());
  if (!m) return null;
  const mes = MESES[m[2].toLowerCase()];
  return mes ? `${m[3]}-${String(mes).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}` : null;
};
// "1.065,07€" → 1065.07 · "-8,15€" → -8.15
const importe = (s) => {
  const n = parseFloat(String(s).replace(/[€\s]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

// Movements of "Cuenta personal (EUR)" in the transactions part of the statement
export const extraerCuentaPersonal = (filas) => {
  const ini = filas.findIndex((f) => f[0] === "Cuentas corrientes Estado de transacciones");
  if (ini < 0) return null;
  const cuenta = filas.findIndex((f, i) => i > ini && f[0] === "Cuenta personal (EUR)");
  if (cuenta < 0) return null;
  const cab = filas.findIndex((f, i) => i > cuenta && f[0] === "Fecha");
  if (cab < 0) return null;
  const col = (n) => filas[cab].indexOf(n);
  const [cF, cD, cC, cI, cS] = [col("Fecha"), col("Descripción"), col("Categoría"), col("Entradas/salidas de dinero"), col("Saldo")];
  const movs = [];
  for (let i = cab + 1; i < filas.length; i++) {
    const f = filas[i];
    const iso = fechaIso(f[cF] || "");
    if (!iso) {
      if (f.some((c) => c) && !f[0].match(/^\d/)) break; // next section title
      continue;
    }
    const v = importe(f[cI]);
    if (v === null) continue;
    movs.push({ f: iso, d: (f[cD] || "").trim(), c: (f[cC] || "").trim(), i: v, s: importe(f[cS]) });
  }
  return movs;
};

// Generic Revolut wording for own transfers (pockets, investment, top-ups from my own card).
// Anything personal (my own name, employer, creditors) is NOT in the code: it lives in the private
// document as `banco.reglas` = { internos: [], nomina: [], deudas: [] } (regular expressions as text).
const INTERNOS_BASE = [/^Al Pocket/i, /^Retirada del Pocket/i, /^To Robo portfolio/i, /^Transfer from Revolut Digital Assets/i, /^Una recarga de Apple Pay/i, /^Recarga$/i];

const compila = (lista) =>
  (lista || []).flatMap((t) => {
    try {
      return [new RegExp(t, "i")];
    } catch {
      return []; // a bad rule is ignored instead of breaking the page
    }
  });
const coincide = (res, texto) => res.some((r) => r.test(texto));

export const esInterno = (m, reglas) => coincide(INTERNOS_BASE, m.d) || coincide(compila(reglas?.internos), m.d);

export const clasifica = (m, reglas) => {
  if (esInterno(m, reglas)) return { tipo: "Traspaso propio", ingreso: m.i > 0, interno: true };
  // Money moved between MY OWN accounts (e.g. to the joint account): counts as a normal movement when
  // looking at one account, and cancels out when several are shown together
  if (coincide(compila(reglas?.entreCuentas), m.d)) return { tipo: m.i > 0 ? "Aportación recibida" : "Aportación a otra cuenta", ingreso: m.i > 0, interno: false, entreCuentas: true };
  if (m.i > 0) {
    let tipo = "Otros ingresos";
    if (coincide(compila(reglas?.nomina), m.d)) tipo = "Nómina";
    else if (/bizum/i.test(m.d)) tipo = "Bizum recibido";
    else if (/^Transferencia de/i.test(m.d)) tipo = "Transferencia recibida";
    else if (m.c === "Reembolso") tipo = "Reembolso";
    return { tipo, ingreso: true, interno: false };
  }
  let tipo = "Otros gastos";
  if (/Agencia Tributaria/i.test(m.d)) tipo = "Impuestos";
  else if (/vodafone|movistar|orange|digi mobil|yoigo/i.test(m.d)) tipo = "Teléfono";
  else if (coincide(compila(reglas?.deudas), m.d)) tipo = "Deudas";
  else if (/^Transferencia a .*&/i.test(m.d)) tipo = "Casa (cuenta conjunta)";
  else if (/bizum/i.test(m.d)) tipo = "Bizum";
  else if (/^Transferencia a|^To /i.test(m.d)) tipo = "Transferencia enviada";
  else if (/hermandad|cofrad/i.test(m.d)) tipo = "Donativos";
  else if (m.c === "Cajero") tipo = "Cajero";
  else if (m.c === "Cambio") tipo = "Cambio de divisa";
  else if (m.c === "Comercio") tipo = "Comercio";
  return { tipo, ingreso: false, interno: false };
};

// Every EUR account section of the statement: [{ titulo, movs }]
export const extraerCuentas = (filas) => {
  const ini = filas.findIndex((f) => f[0] === "Cuentas corrientes Estado de transacciones");
  if (ini < 0) return null;
  const out = [];
  let actual = null;
  let cols = null;
  for (let i = ini + 1; i < filas.length; i++) {
    const f = filas[i];
    const solo = f[0] && !f.slice(1).some((c) => c);
    if (solo && /Estado de transacciones|Transaction Statements/.test(f[0])) break; // next part of the statement
    if (solo && f[0] !== "Extracto de transacción") {
      actual = { titulo: f[0].trim(), movs: [] };
      cols = null;
      out.push(actual);
      continue;
    }
    if (!actual) continue;
    if (f[0] === "Fecha") {
      const col = (n) => f.indexOf(n);
      cols = { f: col("Fecha"), d: col("Descripción"), c: col("Categoría"), i: col("Entradas/salidas de dinero"), s: col("Saldo") };
      continue;
    }
    if (!cols) continue;
    const iso = fechaIso(f[cols.f] || "");
    const v = iso ? importe(f[cols.i]) : null;
    if (iso && v !== null) actual.movs.push({ f: iso, d: (f[cols.d] || "").trim(), c: (f[cols.c] || "").trim(), i: v, s: importe(f[cols.s]) });
  }
  return out.filter((c) => c.movs.length && /\(EUR\)\s*$/.test(c.titulo));
};

export const claveMov = (m) => `${m.f}|${m.d}|${m.i}|${m.s}`;

const clave = (m) => `${m.f}|${m.d}|${m.i}|${m.s}`;

// Adds new movements to the stored ones without duplicating (same date, text, amount and balance)
export const fusionaBanco = (banco, nuevos) => {
  const previos = banco?.movs || [];
  const vistos = new Set(previos.map(clave));
  const anadidos = nuevos.filter((m) => !vistos.has(clave(m)));
  const movs = [...previos, ...anadidos].sort((a, b) => a.f.localeCompare(b.f));
  return {
    banco: { ...banco, cuenta: "Revolut · cuenta personal (EUR)", desde: movs[0]?.f ?? null, hasta: movs[movs.length - 1]?.f ?? null, movs },
    anadidos: anadidos.length,
  };
};
