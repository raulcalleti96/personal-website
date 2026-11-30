import { useEffect, useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Ico } from "./util.jsx";

const COLORES = [
  ["coral", "Esmeralda"], ["azul", "Pino"], ["verde", "Lima"], ["violeta", "Violeta"], ["ambar", "Ámbar"], ["rosa", "Rosa"], ["cian", "Cian"],
];
const vacia = () => ({ id: "", nombre: "", color: "azul", url: "" });

// Dialog to paste the secret iCal links of the user's calendars.
const CalendarConnect = () => {
  const { calDlg, setCalDlg, fuentes, guardarFuentes, calError, calEstado } = useLife();
  const dlg = useRef(null);
  const [lista, setLista] = useState([vacia()]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (calDlg && !d.open) {
      setLista(fuentes.length ? fuentes.map((f) => ({ ...f })) : [vacia()]);
      d.showModal();
    }
    if (!calDlg && d.open) d.close();
  }, [calDlg, fuentes]);

  const cambia = (i, campo, valor) => setLista((l) => l.map((f, k) => (k === i ? { ...f, [campo]: valor } : f)));
  const [aviso, setAviso] = useState("");
  const guardar = async (ev) => {
    ev.preventDefault();
    const publico = lista.find((f) => /\/public\/basic\.ics/i.test(f.url));
    if (publico) {
      setAviso(`"${publico.nombre || "Un calendario"}" tiene el enlace PÚBLICO (…/public/basic.ics), que solo funciona si el calendario es público. Necesitas la "Dirección secreta en formato iCal", que contiene …/private-…/basic.ics.`);
      return;
    }
    setAviso("");
    setGuardando(true);
    const ok = await guardarFuentes(lista);
    setGuardando(false);
    if (ok) setCalDlg(false);
  };

  return (
    <dialog className="modal ancho" ref={dlg} onClose={() => setCalDlg(false)}>
      <form method="dialog" onSubmit={guardar}>
        <h3>Tus calendarios</h3>
        <details className="cal-ayuda">
          <summary>¿De dónde saco el enlace?</summary>
          <ol>
            <li>Abre <b>calendar.google.com</b> en el ordenador, con la cuenta de ese calendario (la del trabajo, la personal…).</li>
            <li>Pulsa la rueda ⚙ → <b>Configuración</b>.</li>
            <li>A la izquierda, en <b>Configuración de mis calendarios</b>, elige el calendario.</li>
            <li>Baja hasta <b>Integrar el calendario</b> y copia la <b>Dirección secreta en formato iCal</b>.</li>
            <li>Pégala aquí abajo. Quien tenga ese enlace puede ver tu calendario: no se lo des a nadie.</li>
          </ol>
          <p style={{ marginTop: 8 }}>Si esa opción no aparece, el administrador de la cuenta de trabajo la ha desactivado. Pídele a tu equipo de IT que la active, o deja ese calendario fuera.</p>
        </details>
        {lista.map((f, i) => (
          <div key={i} className="cal-fuente">
            <label>Nombre<input value={f.nombre} onChange={(e) => cambia(i, "nombre", e.target.value)} placeholder="Trabajo, Personal…" autoComplete="off" /></label>
            <label>Color
              <select value={f.color} onChange={(e) => cambia(i, "color", e.target.value)}>
                {COLORES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <button type="button" className="boton-icono" onClick={() => setLista((l) => l.filter((_, k) => k !== i))} aria-label="Quitar este calendario" title="Quitar">×</button>
            <label className="cal-url">Enlace iCal secreto
              <input value={f.url} onChange={(e) => cambia(i, "url", e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" autoComplete="off" spellCheck="false" />
            </label>
          </div>
        ))}
        <button type="button" className="boton boton-suave" onClick={() => setLista((l) => [...l, vacia()])}><Ico n="mas" />Añadir otro calendario</button>
        {aviso && <p className="cal-error">{aviso}</p>}
        {calEstado === "error" && calError && <p className="cal-error">{calError}</p>}
        <div className="modal-botones">
          <button type="button" className="boton boton-suave" onClick={() => setCalDlg(false)}>Cancelar</button>
          <button type="submit" className="boton boton-fuerte" disabled={guardando}>{guardando ? "Guardando…" : "Guardar y actualizar"}</button>
        </div>
      </form>
    </dialog>
  );
};

export default CalendarConnect;
