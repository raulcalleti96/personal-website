import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { useHabitos } from "./HabitsHealth";
import { cicloActual, devolucionesResumen, gastosDelCiclo, paraVivir, planFilas } from "./finance";
import { Cabecera, Chip, Ico, DIAS, MESES, cap, colorVar, cuando, desdeIso, diasEntre, eur, fechaCorta, iso, masDias } from "./util.jsx";

// ── Lo que vence ───────────────────────────────────────
export const Vence = ({ detalle = false }) => {
  const { HOY, venceItems, toggleVence, fin } = useLife();
  const lista = [...venceItems].sort((a, b) => a.fecha.localeCompare(b.fecha)).sort((a, b) => (a.hecho ? 1 : 0) - (b.hecho ? 1 : 0));
  const mes = lista.filter((v) => !v.hecho && diasEntre(HOY, desdeIso(v.fecha)) <= 31).length;
  const MAX = 6;
  const visibles = detalle ? lista : lista.slice(0, MAX);
  return (
    <Tarjeta id="vence" className="t-vence">
      <Cabecera icono="vence" titulo="Lo que vence">
        {!fin && <Chip>Ejemplo</Chip>}
        <Chip cls={mes ? "chip-aviso" : ""}>{mes} este mes</Chip>
      </Cabecera>
      <ul className="vence-lista">
        {visibles.map((v, i) => {
          const n = diasEntre(HOY, desdeIso(v.fecha));
          const hecho = v.hecho;
          const nivel = hecho ? "hecho" : n < 0 || n <= 7 ? "urgente" : n <= 31 ? "pronto" : "tranquilo";
          const f = desdeIso(v.fecha);
          return (
            <li key={v.id} className={`vence ${nivel}`} style={{ "--i": i }}>
              <div className="vence-dias">
                <strong>{hecho ? <Ico n="check" /> : Math.abs(n)}</strong>
                <small>{hecho ? "hecho" : n < 0 ? "de retraso" : n === 1 ? "día" : "días"}</small>
              </div>
              <div className="vence-texto">
                <b><Ico n={v.tipo} />{v.que}</b>
                <span>{v.detalle}</span>
                <small>{cap(DIAS[f.getDay()])}, {fechaCorta(f)}</small>
              </div>
              <button className={`boton-check ${hecho ? "si" : ""}`} onClick={() => toggleVence(v.id)} aria-label={hecho ? "Marcar como pendiente" : "Marcar como hecho"}>
                <Ico n="check" />
              </button>
            </li>
          );
        })}
        {!lista.length && <li className="vence"><div className="vence-texto"><b>Nada a la vista en las próximas semanas</b></div></li>}
      </ul>
      {lista.length > visibles.length && (
        <p className="nota-pie">Y {lista.length - visibles.length} más: <Link to="/clients/life/vence" className="t-enlace"><b>ver todo</b></Link>.</p>
      )}
    </Tarjeta>
  );
};

// ── Objetivos ──────────────────────────────────────────
export const Objetivos = () => {
  const { D, HOY } = useLife();
  const inicioAno = new Date(HOY.getFullYear(), 0, 1);
  const ritmo = (HOY - inicioAno) / (new Date(HOY.getFullYear() + 1, 0, 1) - inicioAno);
  return (
    <Tarjeta id="objetivos" className="t-objetivos">
      <Cabecera icono="objetivos" titulo={`Objetivos ${HOY.getFullYear()}`}><Chip>Ejemplo</Chip><Chip><i className="marca-ritmo" />dónde deberías ir hoy</Chip></Cabecera>
      <ul className="obj-lista">
        {D.objetivos.map((o, i) => {
          const p = o.hecho / o.meta;
          const falta = o.meta * ritmo - o.hecho;
          const fmt = (n) =>
            o.unidad === "€" ? eur(n) : o.unidad === "kg" ? `${String(Math.round(n * 10) / 10).replace(".", ",")} kg` : `${Math.ceil(n - 0.001)} ${o.unidad}`;
          return (
            <li key={o.nombre} style={{ "--i": i, "--c": colorVar(o.color) }}>
              <div className="obj-cab"><b>{o.nombre}</b><strong>{fmt(o.hecho)}</strong></div>
              <div className="obj-barra"><span style={{ "--p": Math.min(1, p) }} /><i style={{ left: `${ritmo * 100}%` }} /></div>
              <div className="obj-pie">
                <em className={falta <= 0 ? "bien" : "mal"}>{falta <= 0 ? "Vas por delante" : `Te faltan ${fmt(falta)} para ir al día`}</em>
                <small>{o.desde ? o.desde + " · " : ""}meta: {fmt(o.meta)}</small>
              </div>
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
};

// ── Gente que importa ──────────────────────────────────
export const Gente = () => {
  const { D, HOY, eventos, estado, set, avisar } = useLife();
  const ultimaVez = (g) => desdeIso(estado.gente[g.id] || g.ultima);
  const cumples = eventos.filter((e) => e.calendario === "cumples" && e.ini >= HOY).slice(0, 3);
  const lista = [...D.gente].sort((a, b) => diasEntre(ultimaVez(b), HOY) - b.cada - (diasEntre(ultimaVez(a), HOY) - a.cada));
  const toca = lista.filter((g) => diasEntre(ultimaVez(g), HOY) > g.cada).length;
  const cada = (n) => (n === 1 ? "Cada día" : n === 7 ? "Cada semana" : n === 14 ? "Cada 2 semanas" : n === 30 ? "Cada mes" : `Cada ${n} días`);
  return (
    <Tarjeta id="gente" className="t-gente">
      <Cabecera icono="gente" titulo="Gente que importa"><Chip>Ejemplo</Chip><Chip cls={toca ? "chip-aviso" : "chip-bien"}>{toca ? `${toca} por llamar` : "Al día"}</Chip></Cabecera>
      <ul className="gente-lista">
        {lista.map((g, i) => {
          const n = diasEntre(ultimaVez(g), HOY);
          return (
            <li key={g.id} style={{ "--i": i }}>
              <span className="avatar-g" style={{ "--c": g.color }}>{g.nombre[0]}</span>
              <div><b>{g.nombre}</b><small>{cada(g.cada)}</small></div>
              <span className={`gente-cuando ${n > g.cada ? "tarde" : ""}`}>{n === 0 ? "Hoy" : n === 1 ? "Ayer" : `Hace ${n} días`}</span>
              <button
                className={`boton-llamar ${n === 0 ? "si" : ""}`}
                onClick={() => { set.gente({ ...estado.gente, [g.id]: iso(HOY) }); avisar("Apuntado: habéis hablado hoy"); }}
                aria-label={`Ya he hablado con ${g.nombre}`}
              >
                <Ico n={n === 0 ? "check" : "telefono"} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="cumples">
        <h3><Ico n="regalo" />Próximos cumpleaños</h3>
        {cumples.map((c) => (
          <span key={c.inicio}>{c.titulo.replace("Cumple de ", "")} <b>{cuando(diasEntre(HOY, c.ini), HOY)}</b></span>
        ))}
      </div>
    </Tarjeta>
  );
};

// ── Lo que dicen tus datos ─────────────────────────────
export const Datos = () => {
  const { D, HOY, estado, fin } = useLife();
  const { H, hecho, racha } = useHabitos();
  const frases = [];
  if (fin) {
    const m = cicloActual(fin, HOY);
    const gastado = gastosDelCiclo(fin, m).reduce((s, g) => s + g.importe, 0);
    const queda = paraVivir(m) - gastado;
    const dif = queda - fin.media;
    frases.push(["dinero", <>Este ciclo tienes <b>{eur(queda)}</b> para vivir: <b>{eur(Math.abs(dif))}</b> {dif >= 0 ? "por encima" : "por debajo"} de tu media de {eur(fin.media)}.</>, dif >= 0 ? "verde" : "ambar"]);
    const r = devolucionesResumen(fin);
    const pend = r.raquel.total + r.conjunta.total - r.raquel.pagado - r.conjunta.pagado;
    frases.push(["devoluciones", <>Te quedan <b>{eur(pend, true)}</b> por devolver entre {(fin.etiquetas || {}).raquel || "una persona"} y {(fin.etiquetas || {}).conjunta || "la cuenta conjunta"}.</>, "coral"]);
    const filas = planFilas(fin, HOY);
    const mejor = [...filas].sort((a, b) => b.paraVivir - a.paraVivir)[0];
    frases.push(["plan", <>Tu mejor mes del plan es <b>{mejor.mes.toLowerCase()}</b>: {eur(mejor.paraVivir)}, {eur(mejor.porDia, true)} al día.</>, "azul"]);
    const subs = fin.suscripciones.reduce((s, x) => s + x.precio, 0);
    const nomina = (fin.datos.ingresos[0] || {}).importe || 1;
    frases.push(["suscripciones", <>Tus suscripciones suman <b>{eur(subs, true)}</b> al mes, el {Math.round((subs / nomina) * 100)} % de la nómina.</>, "ambar"]);
  } else {
    const andar = H.find((h) => h.id === "andar");
    const con = [], sin = [];
    D.salud.sueno.forEach((s) => (hecho(andar, iso(masDias(desdeIso(s.fecha), -1))) ? con : sin).push(s.horas));
    if (con.length && sin.length) {
      const media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      const dif = Math.round((media(con) - media(sin)) * 60);
      if (dif > 0) frases.push(["luna", <>Los días que andas 8.000 pasos, esa noche duermes <b>{dif} min más</b> de media.</>, "violeta"]);
    }
    const gastos = [...D.dinero.gastos, ...estado.gastos];
    const total = gastos.reduce((s, g) => s + g.importe, 0);
    const diasMes = new Date(HOY.getFullYear(), HOY.getMonth() + 1, 0).getDate();
    const prev = total + ((total - gastos.filter((g) => g.importe >= 300).reduce((s, g) => s + g.importe, 0)) / HOY.getDate()) * (diasMes - HOY.getDate());
    const dif = D.dinero.presupuesto - prev;
    frases.push(["dinero", <>A este ritmo cierras {MESES[HOY.getMonth()]} en <b>{eur(prev)}</b>: {dif >= 0 ? `${eur(dif)} por debajo` : `${eur(-dif)} por encima`} del presupuesto.</>, dif >= 0 ? "verde" : "rojo"]);
    const agua = H.find((h) => h.id === "agua");
    frases.push(["gota", <>Llevas <b>{racha(agua)} días seguidos</b> con 2 litros de agua.</>, "cian"]);
    const ultimaVez = (g) => desdeIso(estado.gente[g.id] || g.ultima);
    const olvidada = D.gente.map((g) => ({ g, n: diasEntre(ultimaVez(g), HOY) })).filter((x) => x.n > x.g.cada).sort((a, b) => b.n / b.g.cada - a.n / a.g.cada)[0];
    if (olvidada) {
      const nom = olvidada.g.nombre.toLowerCase().startsWith("abuela") ? "la abuela" : olvidada.g.nombre;
      frases.push(["telefono", <>Hace <b>{olvidada.n} días</b> que no hablas con {nom}.</>, "coral"]);
    }
    const alMes = D.suscripciones.reduce((s, x) => s + (x.cada === "año" ? x.precio / 12 : x.precio), 0);
    frases.push(["suscripciones", <>Tus suscripciones son <b>{Math.round((alMes / D.dinero.presupuesto) * 100)} %</b> de lo que gastas al mes.</>, "ambar"]);
  }
  return (
    <Tarjeta id="datos" className="t-datos">
      <Cabecera icono="datos" titulo="Lo que dicen tus datos">{!fin && <Chip>Ejemplo</Chip>}</Cabecera>
      <ul className="datos-lista">
        {frases.slice(0, 4).map(([ic, t, c], i) => (
          <li key={i} style={{ "--i": i, "--c": `var(--${c})` }}><span><Ico n={ic} /></span><p>{t}</p></li>
        ))}
      </ul>
    </Tarjeta>
  );
};

// ── Nota rápida ────────────────────────────────────────
export const Nota = () => {
  const { estado, set } = useLife();
  const [texto, setTexto] = useState(estado.nota);
  const [guardado, setGuardado] = useState(false);
  const t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  const cambia = (ev) => {
    const v = ev.target.value;
    setTexto(v);
    clearTimeout(t.current);
    t.current = setTimeout(() => {
      set.nota(v);
      setGuardado(true);
      setTimeout(() => setGuardado(false), 1500);
    }, 400);
  };
  return (
    <Tarjeta id="nota" className="t-nota">
      <Cabecera icono="nota" titulo="Para no olvidarlo"><small className="guardado">{guardado ? "Guardado" : ""}</small></Cabecera>
      <textarea value={texto} onChange={cambia} placeholder="Lo que tengas en la cabeza: se guarda solo." />
    </Tarjeta>
  );
};
