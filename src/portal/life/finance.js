// Pure helpers for the real finance plan (the document loaded from Supabase).
// Nothing in here holds any personal numbers: the data only arrives after login.
import { iso, eur, masDias } from "./util.jsx";
import { clasifica } from "./bankParse";
import { categoriaDe } from "./categorias";

const sign = (l) => (l.tipo === "Ingreso" ? 1 : -1);

// What a line really moves: the REAL amount once it is known, otherwise the planned one.
export const efecto = (l) => sign(l) * (l.real == null ? l.importe : l.real);
export const pagado = (l) => l.real != null;

export const porFecha = (a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999");

// The cycle we are in today (or the nearest one).
export const cicloActual = (doc, HOY) => {
  const h = iso(HOY);
  const m = doc.meses.find((x) => x.desde <= h && h <= x.hasta);
  if (m) return m;
  const antes = doc.meses.filter((x) => x.hasta < h);
  return antes.length ? antes[antes.length - 1] : doc.meses[0];
};

export const paraVivir = (m) => m.lineas.reduce((s, l) => s + efecto(l), 0);
export const paraVivirPrevisto = (m) => m.lineas.reduce((s, l) => s + sign(l) * l.importe, 0);

// Movements the user adds by hand (daily expenses and extra income) that fall inside a cycle
export const gastosDelCiclo = (doc, m) => (doc.gastos || []).filter((g) => g.fecha >= m.desde && g.fecha <= m.hasta);
export const esIngreso = (g) => g.tipo === "ingreso";
export const totalesMovimientos = (doc, m) => {
  const ms = gastosDelCiclo(doc, m);
  return {
    gastado: ms.filter((g) => !esIngreso(g)).reduce((s, g) => s + g.importe, 0),
    ingresado: ms.filter(esIngreso).reduce((s, g) => s + g.importe, 0),
  };
};
// What is left to live on in the cycle: the plan, plus extra income, minus what was spent day to day
export const quedaCiclo = (doc, m) => {
  const t = totalesMovimientos(doc, m);
  return paraVivir(m) + t.ingresado - t.gastado;
};

// Running balance in date order: [{fecha, saldo}]
export const saldos = (m, movimientos = []) => {
  let s = 0;
  return [
    ...m.lineas.filter((l) => l.fecha).map((l) => ({ fecha: l.fecha, delta: efecto(l) })),
    ...movimientos.map((g) => ({ fecha: g.fecha, delta: esIngreso(g) ? g.importe : -g.importe })),
  ]
    .sort(porFecha)
    .map((x) => {
      s += x.delta;
      return { fecha: x.fecha, saldo: s };
    });
};

const GRUPOS = [
  ["Variable", ["Variable"], "coral"],
  ["Fijos", ["Fijo"], "azul"],
  ["Deudas", ["Deuda"], "rojo"],
  ["Anillo", ["Anillo"], "violeta"],
  ["Reposición y Pocket", ["Pocket"], "cian"],
  ["Navidad y puntuales", ["Navidad", "Regalo", "Puntual"], "ambar"],
];
export const porGrupo = (m) =>
  GRUPOS.map(([nombre, tipos, color]) => {
    const ls = m.lineas.filter((l) => tipos.includes(l.tipo));
    return {
      nombre,
      color,
      previsto: ls.reduce((s, l) => s + l.importe, 0),
      real: ls.filter(pagado).reduce((s, l) => s + l.real, 0),
      hecho: ls.filter(pagado).reduce((s, l) => s + l.importe, 0),
    };
  }).filter((g) => g.previsto > 0);

// Month sequence of the plan with the year worked out (Diciembre 2026 → Junio 2027).
const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const planAnio = (doc) => {
  const primero = doc.meses[0];
  const m0 = MESES_L.indexOf(doc.plan[0].mes.toLowerCase());
  const y0 = primero.anio;
  return doc.plan.map((p) => {
    const mi = MESES_L.indexOf(p.mes.toLowerCase());
    return { ...p, mesNum: mi, anio: mi >= m0 ? y0 : y0 + 1 };
  });
};

// Plan rows: the months that have a real cycle use it, the rest use the plan figure.
export const planFilas = (doc, HOY) => {
  const ciclo = cicloActual(doc, HOY);
  return planAnio(doc).map((p) => {
    const hoja = doc.meses.find((m) => m.anio === p.anio && m.id === `${p.anio}-${String(p.mesNum + 1).padStart(2, "0")}`);
    // extra income of the cycle raises what is left to live on; day-to-day spending does not (the plan already assumes it)
    const pv = hoja ? paraVivir(hoja) + totalesMovimientos(doc, hoja).ingresado : p.paraVivir;
    return { ...p, paraVivir: pv, porDia: pv / 30, actual: hoja ? hoja.id === ciclo.id : false };
  });
};

export const colchonFilas = (doc, HOY) => {
  let acum = 0;
  return planFilas(doc, HOY).map((p, i) => {
    const c = doc.colchon[i] || { arbitraje: 0, extras: 0 };
    const excedente = p.paraVivir - doc.media;
    const alColchon = excedente + c.arbitraje + c.extras;
    acum += alColchon;
    return { mes: p.mes, paraVivir: p.paraVivir, excedente, arbitraje: c.arbitraje, extras: c.extras, alColchon, acumulado: acum };
  });
};

export const devolucionesResumen = (doc) => {
  const f = doc.devoluciones;
  const suma = (k, solo) => f.filter((x) => (solo ? x.hecho : true)).reduce((s, x) => s + x[k], 0);
  return {
    raquel: { total: suma("raquel"), pagado: suma("raquel", true) },
    conjunta: { total: suma("conjunta"), pagado: suma("conjunta", true) },
  };
};

export const pocketViaje = (doc) => {
  if (!doc.pocketViaje) return null;
  const hechos = doc.meses.flatMap((m) => m.lineas).filter((l) => l.concepto.startsWith("Pocket · Viaje") && pagado(l)).length;
  return { total: doc.pocketViaje.total, puesto: Math.min(doc.pocketViaje.total, hechos * doc.pocketViaje.porMes) };
};

// Next charge date of a monthly subscription (day of month, clamped to month length)
export const proximoCobro = (dia, HOY) => {
  const pon = (y, m) => new Date(y, m, Math.min(dia, new Date(y, m + 1, 0).getDate()));
  let d = pon(HOY.getFullYear(), HOY.getMonth());
  if (d < HOY) d = pon(HOY.getFullYear(), HOY.getMonth() + 1);
  return iso(d);
};
const PALETA = ["#4FA377", "#2ED39A", "#A3E635", "#B39DFF", "#FFC24B", "#4FD1E8", "#8FBF9A", "#8A93A6"];
export const suscripcionesReales = (doc, HOY) =>
  doc.suscripciones.map((s, i) => ({ nombre: s.nombre, precio: s.precio, cada: "mes", cobro: proximoCobro(s.dia, HOY), color: PALETA[i % PALETA.length], letra: s.nombre[0] }));

const ICONO_TIPO = { Anillo: "papeles", Deuda: "papeles", Fijo: "suscripciones", Variable: "casa", Pocket: "ahorro", Navidad: "regalo", Regalo: "regalo", Puntual: "papeles", Ingreso: "dinero" };

// "Lo que vence": the unpaid dated lines of the next weeks, same shape as the sample items.
export const venceReal = (doc, HOY) => {
  const limite = iso(masDias(HOY, 45));
  const desde = iso(masDias(HOY, -10));
  return doc.meses
    .flatMap((m) => m.lineas)
    .filter((l) => l.fecha && !pagado(l) && l.importe > 0 && l.fecha >= desde && l.fecha <= limite)
    .sort(porFecha)
    .map((l) => ({
      id: l.id,
      que: l.concepto,
      detalle: `${l.tipo === "Ingreso" ? "Entra" : "Sale"} ${eur(l.importe, true)}${l.aprox ? " · fecha aproximada" : ""} · ${l.tipo}`,
      fecha: l.fecha,
      tipo: ICONO_TIPO[l.tipo] || "papeles",
    }));
};

// Immutable edits of the document
export const conLinea = (doc, id, fn) => ({
  ...doc,
  meses: doc.meses.map((m) => ({ ...m, lineas: m.lineas.map((l) => (l.id === id ? fn(l) : l)) })),
});

export const valido = (d) =>
  d && d.version === 1 && Array.isArray(d.meses) && d.meses.length && Array.isArray(d.plan) && Array.isArray(d.devoluciones) && Array.isArray(d.colchon);

// ── Histórico: every movement the app knows about, by year ────────────────────────────────
// The bank statement (doc.banco) is the source of truth up to its last date. After that date the
// app falls back to the plan lines (REAL amount once paid, "previsto" otherwise) and to the
// movements added by hand. Own transfers (pockets, investments…) are kept but flagged `interno`.
export const libroMayor = (doc) => {
  const out = [];
  const corte = doc.banco?.hasta || null;
  (doc.banco?.movs || []).forEach((m, i) => {
    const c = clasifica(m, doc.banco.reglas);
    out.push({ id: "b" + i, fecha: m.f, concepto: m.d, tipo: c.tipo, importe: Math.abs(m.i), ingreso: c.ingreso, interno: c.interno, real: true, banco: true });
  });
  doc.meses.forEach((m) => {
    m.lineas.forEach((l) => {
      const real = pagado(l);
      const importe = real ? l.real : l.importe;
      const fecha = l.fecha || m.hasta;
      if (!importe || (corte && fecha <= corte)) return;
      out.push({ id: l.id, fecha, concepto: l.concepto, tipo: l.tipo, importe, ingreso: l.tipo === "Ingreso", real });
    });
  });
  (doc.gastos || []).forEach((g) => {
    if (corte && g.fecha <= corte) return;
    out.push({ id: g.id, fecha: g.fecha, concepto: g.concepto, tipo: esIngreso(g) ? "Ingreso extra" : "Día a día", importe: g.importe, ingreso: esIngreso(g), real: true });
  });
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
};

export const sumaDias = (iso0, n) => {
  const d = new Date(iso0 + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const diasEntreIso = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

// Pay days: the dates a salary comes in (every payroll line of at least half the usual amount)
export const diasDeCobro = (libro) => {
  const nom = libro.filter((x) => x.ingreso && !x.interno && (x.tipo === "Nómina" || /n[oó]mina/i.test(x.concepto)));
  if (!nom.length) return [];
  const imp = nom.map((x) => x.importe).sort((a, b) => a - b);
  const mediana = imp[Math.floor(imp.length / 2)];
  return [...new Set(nom.filter((x) => x.importe >= mediana * 0.5).map((x) => x.fecha))].sort();
};

// Pay cycles: from each pay day to the day before the next one. Named after the month they end in.
export const ciclosDeCobro = (libro) => {
  const cobros = diasDeCobro(libro);
  if (cobros.length < 2 || !libro.length) return [];
  const ultima = libro[libro.length - 1].fecha;
  const out = [];
  if (libro[0].fecha < cobros[0]) out.push({ desde: libro[0].fecha, hasta: sumaDias(cobros[0], -1), parcial: true });
  cobros.forEach((c, i) => {
    const sig = cobros[i + 1];
    out.push({ desde: c, hasta: sig ? sumaDias(sig, -1) : sumaDias(c, 30), enCurso: !sig && ultima <= sumaDias(c, 30) });
  });
  return out.map((c) => ({ ...c, mes: Number(c.hasta.slice(5, 7)) - 1, anio: Number(c.hasta.slice(0, 4)) }));
};

// Real balance of the bank account (the statement's own "Saldo" column) at the end of a day
export const saldoEn = (banco, fecha) => {
  const movs = banco?.movs;
  if (!movs?.length) return null;
  let s = movs[0].s - movs[0].i; // opening balance
  for (const m of movs) {
    if (m.f > fecha) break;
    s = m.s;
  }
  return s;
};

// Summary of any date range. With `porMeses` it also fills the 12 calendar months of the year.
export const resumenRango = (libro, desde, hasta, conPrevisto, { porMeses = false } = {}) => {
  const del = libro.filter((x) => x.fecha >= desde && x.fecha <= hasta && (conPrevisto || x.real));
  const propios = del.filter((x) => !x.interno);
  const gastos = propios.filter((x) => !x.ingreso);
  const ingresos = propios.filter((x) => x.ingreso);
  const suma = (l) => l.reduce((t, x) => t + x.importe, 0);
  const meses = Array.from({ length: 12 }, () => ({ ing: 0, gas: 0 }));
  const nDias = diasEntreIso(desde, hasta) + 1;
  const dias = porMeses ? [] : Array.from({ length: nDias }, (_, i) => ({ fecha: sumaDias(desde, i), ing: 0, gas: 0 }));
  propios.forEach((x) => {
    const k = x.ingreso ? "ing" : "gas";
    meses[Number(x.fecha.slice(5, 7)) - 1][k] += x.importe;
    const d = dias[diasEntreIso(desde, x.fecha)];
    if (d) d[k] += x.importe;
  });
  const agrupa = (lista, clave) => {
    const o = {};
    const colores = {};
    lista.forEach((x) => {
      const k = clave(x);
      o[k] = (o[k] || 0) + x.importe;
      if (x.catColor && !colores[k]) colores[k] = x.catColor;
    });
    return Object.entries(o).map(([nombre, total]) => ({ nombre, total, color: colores[nombre] })).sort((a, b) => b.total - a.total);
  };
  const mayor = (l) => l.reduce((best, x) => (!best || x.importe > best.importe ? x : best), null);
  const mesesConGasto = meses.filter((m) => m.gas > 0).length;
  const peorMes = meses.reduce((best, m, i) => (m.gas > (best.gas ?? 0) ? { ...m, i } : best), { gas: 0 });
  const peorDia = dias.reduce((best, d) => (d.gas > (best.gas ?? 0) ? d : best), { gas: 0 });
  const traspasos = del.filter((x) => x.interno);
  return {
    desde,
    hasta,
    nDias,
    n: del.length,
    ingresos: suma(ingresos),
    gastos: suma(gastos),
    balance: suma(ingresos) - suma(gastos),
    ahorro: suma(ingresos) > 0 ? (suma(ingresos) - suma(gastos)) / suma(ingresos) : null,
    maxGasto: mayor(gastos),
    maxIngreso: mayor(ingresos),
    mediaMes: mesesConGasto ? suma(gastos) / mesesConGasto : 0,
    mediaDia: gastos.length && !porMeses ? suma(gastos) / nDias : 0,
    peorMes: peorMes.gas > 0 ? peorMes : null,
    peorDia: peorDia.gas > 0 ? peorDia : null,
    meses,
    dias,
    porTipo: agrupa(gastos, (x) => x.catNombre || x.tipo).map((t) => ({ tipo: t.nombre, total: t.total, color: t.color })),
    ingresosPorTipo: agrupa(ingresos, (x) => x.catNombre || x.tipo).map((t) => ({ tipo: t.nombre, total: t.total, color: t.color })),
    conceptos: agrupa(gastos, (x) => x.concepto.replace(/\s+/g, " ").slice(0, 34)).slice(0, 8),
    top: [...gastos].sort((a, b) => b.importe - a.importe).slice(0, 5),
    traspasos: { n: traspasos.length, total: traspasos.reduce((t, x) => t + (x.ingreso ? x.importe : -x.importe), 0) },
    lista: [...del].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.importe - a.importe),
  };
};

// Whole year (mes = null) or one calendar month (0-11)
export const resumenAnio = (libro, anio, conPrevisto, mes = null) => {
  if (mes === null) return resumenRango(libro, `${anio}-01-01`, `${anio}-12-31`, conPrevisto, { porMeses: true });
  const m = String(mes + 1).padStart(2, "0");
  return resumenRango(libro, `${anio}-${m}-01`, `${anio}-${m}-${String(new Date(anio, mes + 1, 0).getDate()).padStart(2, "0")}`, conPrevisto);
};

// Ledger built from the accounts the user selected (ids) and their movements.
// With several accounts selected, transfers between the user's own accounts cancel out.
export const libroDeCuentas = ({ doc, cuentas, movs, sel }) => {
  const out = [];
  const varias = sel.length > 1;
  let usaPlan = false;
  let corte = null;
  sel.forEach((id) => {
    const cuenta = cuentas.find((c) => c.id === id);
    if (!cuenta) return;
    const cfg = cuenta.config || {};
    const filas = movs[id] || [];
    filas.forEach((r) => {
      const m = { d: r.concepto, c: r.banco_cat || "", i: Number(r.importe), f: r.fecha, s: r.saldo };
      const k = clasifica(m, cfg.reglas);
      const cat = categoriaDe(r.concepto, r.categoria, cfg);
      out.push({
        id: r.id,
        fecha: r.fecha,
        concepto: r.concepto,
        tipo: k.tipo,
        importe: Math.abs(m.i),
        ingreso: k.ingreso,
        interno: k.interno || (varias && Boolean(k.entreCuentas)),
        real: true,
        banco: true,
        manual: r.manual,
        cuentaId: id,
        cuentaNombre: cuenta.nombre,
        cuentaColor: cuenta.color,
        categoria: cat?.id || null,
        catNombre: cat?.nombre || null,
        catColor: cat?.color || null,
        explicita: Boolean(r.categoria),
      });
    });
    if (cfg.plan && doc) {
      usaPlan = true;
      const ultima = filas.length ? filas[filas.length - 1].fecha : null;
      if (ultima && (!corte || ultima > corte)) corte = ultima;
    }
  });
  if (usaPlan && doc) {
    doc.meses.forEach((m) => {
      m.lineas.forEach((l) => {
        const real = pagado(l);
        const importe = real ? l.real : l.importe;
        const fecha = l.fecha || m.hasta;
        if (!importe || (corte && fecha <= corte)) return;
        out.push({ id: l.id, fecha, concepto: l.concepto, tipo: l.tipo, importe, ingreso: l.tipo === "Ingreso", real });
      });
    });
    (doc.gastos || []).forEach((g) => {
      if (corte && g.fecha <= corte) return;
      out.push({ id: g.id, fecha: g.fecha, concepto: g.concepto, tipo: esIngreso(g) ? "Ingreso extra" : "Día a día", importe: g.importe, ingreso: esIngreso(g), real: true });
    });
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
};

// Real balance of one account (the statement's own balance column) at the end of a day
export const saldoDeFilas = (filas, fecha) => {
  const con = filas.filter((r) => r.saldo !== null && r.saldo !== undefined);
  if (!con.length) return null;
  let s = Number(con[0].saldo) - Number(con[0].importe);
  for (const r of con) {
    if (r.fecha > fecha) break;
    s = Number(r.saldo);
  }
  return s;
};
