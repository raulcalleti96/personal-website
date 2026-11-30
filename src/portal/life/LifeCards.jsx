import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { useHabitos } from "./HabitsHealth";
import { cicloActual, devolucionesResumen, gastosDelCiclo, paraVivir, planFilas } from "./finance";
import { Cabecera, Chip, Ico, DIAS, MESES, cap, colorVar, desdeIso, diasEntre, eur, fechaCorta, num } from "./util.jsx";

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

// ── Objetivos del año ──────────────────────────────────
const COLORES_OBJ = [["coral", "Esmeralda"], ["azul", "Pino"], ["verde", "Lima"], ["violeta", "Violeta"], ["ambar", "Ámbar"], ["rosa", "Rosa"], ["cian", "Cian"]];
const UNIDADES = ["€", "kg", "km", "libros", "lecciones", "veces", "días", "horas"];
const fmtObj = (n, unidad) =>
  unidad === "€" ? eur(n) : unidad === "kg" ? `${String(Math.round(n * 10) / 10).replace(".", ",")} kg` : `${num(Math.round(n * 10) / 10)}${unidad ? " " + unidad : ""}`;
const aNumero = (t) => parseFloat(String(t).replace(/\./g, "").replace(",", "."));

export const Objetivos = () => {
  const { HOY, goals, avisar } = useLife();
  const anioActual = HOY.getFullYear();
  const [anio, setAnio] = useState(anioActual);
  const dlgNuevo = useRef(null);
  const dlgEdit = useRef(null);
  const [nuevo, setNuevo] = useState({ nombre: "", meta: "", unidad: "", color: "coral" });
  const [edit, setEdit] = useState(null);
  const lista = goals.doc.objetivos.filter((o) => o.anio === anio);

  // Share of the year that has gone by: 0 for next year, 1 for a past one
  const ritmo = anio > anioActual ? 0 : anio < anioActual ? 1 : (HOY - new Date(anio, 0, 1)) / (new Date(anio + 1, 0, 1) - new Date(anio, 0, 1));

  const abreNuevo = () => {
    setNuevo({ nombre: "", meta: "", unidad: "", color: "coral" });
    dlgNuevo.current.showModal();
  };
  const crea = (ev) => {
    ev.preventDefault();
    const meta = aNumero(nuevo.meta);
    const nombre = nuevo.nombre.trim();
    if (!nombre || !(meta > 0)) return avisar("Pon un nombre y una meta mayor que 0");
    goals.editar((d) => ({ ...d, objetivos: [...d.objetivos, { id: "o" + Date.now().toString(36), nombre, meta, hecho: 0, unidad: nuevo.unidad.trim(), color: nuevo.color, anio }] }));
    dlgNuevo.current.close();
    avisar("Objetivo creado");
  };
  const abreEdit = (o) => {
    setEdit({ ...o, hechoTxt: String(o.hecho).replace(".", ","), confirmar: false });
    setTimeout(() => dlgEdit.current?.showModal(), 0);
  };
  const guarda = (ev) => {
    ev.preventDefault();
    const hecho = aNumero(edit.hechoTxt);
    if (!(hecho >= 0)) return avisar("Pon un número, por ejemplo 12,5");
    goals.editar((d) => ({ ...d, objetivos: d.objetivos.map((o) => (o.id === edit.id ? { ...o, hecho } : o)) }));
    dlgEdit.current.close();
  };
  const borra = () => {
    if (!edit.confirmar) return setEdit({ ...edit, confirmar: true });
    goals.editar((d) => ({ ...d, objetivos: d.objetivos.filter((o) => o.id !== edit.id) }));
    dlgEdit.current.close();
    avisar("Objetivo borrado");
  };

  return (
    <Tarjeta id="objetivos" className="t-objetivos">
      <Cabecera icono="objetivos" titulo={`Objetivos ${anio}`}>
        <div className="segmento" role="tablist">
          {[anioActual, anioActual + 1].map((a) => (
            <button key={a} role="tab" aria-selected={anio === a} onClick={() => setAnio(a)}>{a}</button>
          ))}
        </div>
        <button className="boton boton-fuerte" onClick={abreNuevo}><Ico n="mas" />Objetivo</button>
      </Cabecera>
      {lista.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="objetivos" />
          <p><b>{anio > anioActual ? `Aún no has fijado objetivos para ${anio}.` : `Aún no tienes objetivos para ${anio}.`}</b> Ponte una meta con número (ahorrar 6.000 €, leer 20 libros, correr 600 km…) y ve apuntando tu progreso.</p>
          <button className="boton boton-suave" onClick={abreNuevo}><Ico n="mas" />Crear un objetivo</button>
        </div>
      ) : (
        <ul className="obj-lista">
          {lista.map((o, i) => {
            const p = o.hecho / o.meta;
            const falta = o.meta * ritmo - o.hecho;
            return (
              <li key={o.id} style={{ "--i": i, "--c": colorVar(o.color) }}>
                <div className="obj-cab">
                  <b>{o.nombre}</b>
                  <span className="obj-valor"><strong>{fmtObj(o.hecho, o.unidad)}</strong>
                    <button className="obj-editar" onClick={() => abreEdit(o)} title="Actualizar el progreso" aria-label={`Actualizar ${o.nombre}`}><Ico n="nota" /></button>
                  </span>
                </div>
                <div className="obj-barra"><span style={{ "--p": Math.min(1, p) }} />{ritmo > 0 && ritmo < 1 && <i style={{ left: `${ritmo * 100}%` }} />}</div>
                <div className="obj-pie">
                  <em className={p >= 1 || falta <= 0 ? "bien" : "mal"}>
                    {p >= 1 ? "¡Conseguido!" : ritmo === 0 ? `Empieza el 1 de enero de ${anio}` : falta <= 0 ? "Vas por delante" : `Te faltan ${fmtObj(falta, o.unidad)} para ir al día`}
                  </em>
                  <small>meta: {fmtObj(o.meta, o.unidad)}</small>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <dialog className="modal" ref={dlgNuevo}>
        <form method="dialog" onSubmit={crea}>
          <h3>Nuevo objetivo de {anio}</h3>
          <label>¿Qué quieres conseguir?
            <input value={nuevo.nombre} onChange={(e) => { const v = e.target.value; setNuevo((n) => ({ ...n, nombre: v })); }} required maxLength={50} placeholder="Leer 20 libros" autoComplete="off" />
          </label>
          <label>Meta (número)
            <input value={nuevo.meta} onChange={(e) => { const v = e.target.value; setNuevo((n) => ({ ...n, meta: v })); }} required inputMode="decimal" placeholder="20" autoComplete="off" />
          </label>
          <label>Unidad (opcional)
            <input value={nuevo.unidad} onChange={(e) => { const v = e.target.value; setNuevo((n) => ({ ...n, unidad: v })); }} list="unidades-objetivo" maxLength={14} placeholder="libros, €, km…" autoComplete="off" />
            <datalist id="unidades-objetivo">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
          </label>
          <div className="hab-opciones">
            <span>Color</span>
            <div className="hab-colores">
              {COLORES_OBJ.map(([v, t]) => (
                <button type="button" key={v} className={nuevo.color === v ? "sel" : ""} style={{ "--c": colorVar(v) }} onClick={() => setNuevo((x) => ({ ...x, color: v }))} title={t} aria-label={t} aria-pressed={nuevo.color === v} />
              ))}
            </div>
          </div>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={() => dlgNuevo.current.close()}>Cancelar</button>
            <button type="submit" className="boton boton-fuerte">Crear</button>
          </div>
        </form>
      </dialog>

      <dialog className="modal" ref={dlgEdit} onClose={() => setEdit(null)}>
        {edit && (
          <form method="dialog" onSubmit={guarda}>
            <h3>{edit.nombre}</h3>
            <p className="nota-pie" style={{ marginTop: 0, marginBottom: 12 }}>Meta: {fmtObj(edit.meta, edit.unidad)} · {edit.anio}</p>
            <label>Lo que llevas{edit.unidad ? ` (${edit.unidad})` : ""}
              <input value={edit.hechoTxt} onChange={(e) => { const v = e.target.value; setEdit((x) => ({ ...x, hechoTxt: v })); }} required inputMode="decimal" autoComplete="off" />
            </label>
            <div className="modal-botones">
              <button type="button" className="boton boton-suave" onClick={borra} style={edit.confirmar ? { color: "var(--rojo)" } : undefined}>{edit.confirmar ? "¿Seguro? Borrar" : "Borrar objetivo"}</button>
              <button type="submit" className="boton boton-fuerte">Guardar</button>
            </div>
          </form>
        )}
      </dialog>
    </Tarjeta>
  );
};

// ── Lo que dicen tus datos ─────────────────────────────
export const Datos = () => {
  const { D, HOY, estado, fin } = useLife();
  const { H, racha } = useHabitos();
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
    const gastos = [...D.dinero.gastos, ...estado.gastos];
    const total = gastos.reduce((s, g) => s + g.importe, 0);
    const diasMes = new Date(HOY.getFullYear(), HOY.getMonth() + 1, 0).getDate();
    const prev = total + ((total - gastos.filter((g) => g.importe >= 300).reduce((s, g) => s + g.importe, 0)) / HOY.getDate()) * (diasMes - HOY.getDate());
    const dif = D.dinero.presupuesto - prev;
    frases.push(["dinero", <>A este ritmo cierras {MESES[HOY.getMonth()]} en <b>{eur(prev)}</b>: {dif >= 0 ? `${eur(dif)} por debajo` : `${eur(-dif)} por encima`} del presupuesto.</>, dif >= 0 ? "verde" : "rojo"]);
    const alMes = D.suscripciones.reduce((s, x) => s + (x.cada === "año" ? x.precio / 12 : x.precio), 0);
    frases.push(["suscripciones", <>Tus suscripciones son <b>{Math.round((alMes / D.dinero.presupuesto) * 100)} %</b> de lo que gastas al mes.</>, "ambar"]);
  }
  const mejor = H.map((h) => ({ h, r: racha(h) })).sort((a, b) => b.r - a.r)[0];
  if (mejor && mejor.r >= 2) frases.push(["gota", <>Llevas <b>{mejor.r} días seguidos</b> con «{mejor.h.nombre}».</>, "cian"]);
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
