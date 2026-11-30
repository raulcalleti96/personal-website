import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { Cabecera, Ico, DIAS, MESES, cap, colorVar, hm, iso, masDias } from "./util.jsx";

const Semana = () => {
  const { HOY, AHORA, eventos, colorCal } = useLife();
  const lunes = masDias(HOY, -((HOY.getDay() + 6) % 7));
  return (
    <div className="semana">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = masDias(lunes, i);
        const evs = eventos.filter((e) => iso(e.ini) === iso(d));
        const esHoy = iso(d) === iso(HOY);
        return (
          <div key={i} className={`sem-dia ${esHoy ? "hoy" : ""} ${d < HOY ? "pasado" : ""}`}>
            <div className="sem-cab"><small>{DIAS[d.getDay()].slice(0, 3)}</small><strong>{d.getDate()}</strong></div>
            <div className="sem-evs">
              {evs.map((e, k) =>
                e.todoElDia ? (
                  <div key={k} className="sem-ev todo" style={{ "--c": colorCal(e.calendario), "--i": k }}>
                    <Ico n="regalo" /><b>{e.titulo}</b>
                  </div>
                ) : (
                  <div key={k} className={`sem-ev ${e.fin && e.fin <= AHORA ? "hecho" : ""}`} style={{ "--c": colorCal(e.calendario), "--i": k }}>
                    <small>{hm(e.ini)}</small><b>{e.titulo}</b>
                  </div>
                ),
              )}
              {!evs.length && <div className="sem-vacio">Libre</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Mes = () => {
  const { HOY, eventos, colorCal } = useLife();
  const primero = new Date(HOY.getFullYear(), HOY.getMonth(), 1);
  const inicio = masDias(primero, -((primero.getDay() + 6) % 7));
  const celdas = [];
  for (let i = 0; i < 42; i++) {
    const d = masDias(inicio, i);
    if (i >= 35 && d.getMonth() !== HOY.getMonth()) break;
    const evs = eventos.filter((e) => iso(e.ini) === iso(d));
    const cumple = evs.find((e) => e.calendario === "cumples");
    celdas.push(
      <div key={i} className={`mes-dia ${d.getMonth() !== HOY.getMonth() ? "fuera" : ""} ${iso(d) === iso(HOY) ? "hoy" : ""} ${d < HOY ? "pasado" : ""}`}>
        <strong>{d.getDate()}</strong>
        {cumple && <span className="mes-cumple"><Ico n="regalo" />{cumple.titulo.replace("Cumple de ", "")}</span>}
        <span className="mes-puntos">
          {evs.filter((e) => !e.todoElDia).slice(0, 5).map((e, k) => <i key={k} style={{ background: colorCal(e.calendario) }} />)}
        </span>
      </div>,
    );
  }
  return (
    <div className="mes">
      <div className="mes-titulo">{cap(MESES[HOY.getMonth()])} {HOY.getFullYear()}</div>
      <div className="mes-cab">{["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="mes-rejilla">{celdas}</div>
    </div>
  );
};

const CalendarCard = () => {
  const { CAL, calEstado, estado, set, setCalDlg, recargarCal } = useLife();
  const real = CAL.fuente !== "ninguno";
  const cargando = calEstado === "cargando" && !real;
  const vista = estado.vistaCal;
  return (
    <Tarjeta id="calendario" className="t-calendario">
      <Cabecera icono="calendario" titulo="Calendario">
        <div className="t-acciones">
          <button className="insignia-google" onClick={() => setCalDlg(true)} title={real ? "Ajustes de tus calendarios" : "Conectar tus calendarios"}>
            <Ico n="google" />{real ? "Tus calendarios" : "Conectar calendarios"}
          </button>
          {real && (
            <button className="boton-icono" onClick={recargarCal} disabled={calEstado === "cargando"} title="Actualizar la agenda" aria-label="Actualizar la agenda">
              <Ico n="recargar" />
            </button>
          )}
          <div className="segmento" role="tablist">
            {["semana", "mes"].map((v) => (
              <button key={v} role="tab" aria-selected={vista === v} onClick={() => set.vistaCal(v)}>{cap(v)}</button>
            ))}
          </div>
        </div>
      </Cabecera>
      {cargando ? (
        <p className="cal-cargando">Cargando tu agenda…</p>
      ) : !real ? (
        <div className="cal-vacio">
          <Ico n="calendario" />
          <p><b>Aún no has conectado ningún calendario.</b> Pega el enlace secreto de tus calendarios de Google (o el enlace de uno de iCloud) y verás aquí tu semana.</p>
          <button className="boton boton-suave" onClick={() => setCalDlg(true)}><Ico n="enlace" />Conectar calendarios</button>
        </div>
      ) : vista === "semana" ? <Semana /> : <Mes />}
      <div className="leyenda">
        {CAL.calendarios.map((c) => (
          <span key={c.id}><i style={{ background: colorVar(c.color) }} />{c.nombre}</span>
        ))}
      </div>
    </Tarjeta>
  );
};

export default CalendarCard;
