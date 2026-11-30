import { useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { Cabecera, Chip, Ico, cuando, desdeIso, diasEntre, fechaCorta, iso } from "./util.jsx";

const MAX_VISIBLES = 8;

// Pending first (with a date: by date; without: oldest first), done ones apart
export const ordenaTareas = (lista) => {
  const pend = lista.filter((t) => !t.hecha).sort((a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999") || a.creada.localeCompare(b.creada));
  const hechas = lista.filter((t) => t.hecha).sort((a, b) => (b.hechaEn || "").localeCompare(a.hechaEn || ""));
  return { pend, hechas };
};

const Tareas = ({ detalle = false }) => {
  const { HOY, tareas } = useLife();
  const [texto, setTexto] = useState("");
  const [fecha, setFecha] = useState("");
  const [verHechas, setVerHechas] = useState(false);
  const { pend, hechas } = ordenaTareas(tareas.doc.tareas);
  const visibles = detalle ? pend : pend.slice(0, MAX_VISIBLES);
  const paraHoy = pend.filter((t) => t.fecha && t.fecha <= iso(HOY)).length;

  const anade = (ev) => {
    ev.preventDefault();
    const t = texto.trim();
    if (!t) return;
    tareas.editar((d) => ({ ...d, tareas: [...d.tareas, { id: "t" + Date.now().toString(36), texto: t, fecha: fecha || null, hecha: false, creada: new Date().toISOString() }] }));
    setTexto("");
    setFecha("");
  };
  const alterna = (id) =>
    tareas.editar((d) => ({ ...d, tareas: d.tareas.map((t) => (t.id === id ? { ...t, hecha: !t.hecha, hechaEn: t.hecha ? null : new Date().toISOString() } : t)) }));
  const borra = (id) => tareas.editar((d) => ({ ...d, tareas: d.tareas.filter((t) => t.id !== id) }));
  const limpiaHechas = () => tareas.editar((d) => ({ ...d, tareas: d.tareas.filter((t) => !t.hecha) }));

  const Fila = ({ t, i }) => {
    const n = t.fecha ? diasEntre(HOY, desdeIso(t.fecha)) : null;
    const nivel = t.hecha || n === null ? "" : n < 0 ? "tarde" : n === 0 ? "hoy" : "";
    return (
      <li className={`tarea ${t.hecha ? "hecha" : ""}`} style={{ "--i": i }}>
        <button className={`boton-check ${t.hecha ? "si" : ""}`} onClick={() => alterna(t.id)} aria-label={t.hecha ? "Marcar como pendiente" : "Marcar como hecha"}><Ico n="check" /></button>
        <span className="tarea-texto">{t.texto}</span>
        {t.fecha && <span className={`tarea-fecha ${nivel}`} title={fechaCorta(desdeIso(t.fecha))}>{cuando(n, HOY)}</span>}
        <button className="tarea-borrar" onClick={() => borra(t.id)} title="Borrar" aria-label={`Borrar ${t.texto}`}>×</button>
      </li>
    );
  };

  return (
    <Tarjeta id="tareas" className="t-tareas">
      <Cabecera icono="tareas" titulo="Tareas">
        {paraHoy > 0 && <Chip cls="chip-aviso">{paraHoy} para hoy</Chip>}
        <Chip>{pend.length} {pend.length === 1 ? "pendiente" : "pendientes"}</Chip>
      </Cabecera>
      <form className="tarea-nueva" onSubmit={anade}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={120} placeholder="Anota algo que tengas que hacer…" autoComplete="off" aria-label="Nueva tarea" />
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha límite (opcional)" title="Fecha límite (opcional)" />
        <button type="submit" className="boton boton-fuerte" disabled={!texto.trim()}><Ico n="mas" />Anotar</button>
      </form>
      {pend.length === 0 ? (
        <p className="tarea-vacio">{hechas.length ? "Todo hecho. Respira." : "Nada pendiente. Anota lo que se te venga a la cabeza y se queda aquí."}</p>
      ) : (
        <ul className="tarea-lista">{visibles.map((t, i) => <Fila key={t.id} t={t} i={i} />)}</ul>
      )}
      {!detalle && pend.length > visibles.length && (
        <p className="nota-pie">Y {pend.length - visibles.length} más: <Link className="t-enlace" to="/clients/life/tareas"><b>ver todas</b></Link>.</p>
      )}
      {hechas.length > 0 && (
        <div className="tarea-hechas">
          <button className="enlace" onClick={() => setVerHechas((v) => !v)}>{verHechas ? "Ocultar" : "Ver"} hechas ({hechas.length})</button>
          {verHechas && (
            <>
              <ul className="tarea-lista">{hechas.slice(0, detalle ? 100 : 10).map((t, i) => <Fila key={t.id} t={t} i={i} />)}</ul>
              <button className="enlace" onClick={limpiaHechas}>Borrar las hechas</button>
            </>
          )}
        </div>
      )}
    </Tarjeta>
  );
};

export default Tareas;
