import { useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Tarjeta, Cuenta } from "./Tarjeta";
import { Anillo, Barras, Calor, area } from "./charts";
import { Cabecera, Chip, Ico, DIAS, DIAS_C, colorVar, cuando, desdeIso, diasEntre, hm, iso, masDias, num } from "./util.jsx";

// The user's own habits and what they ticked (stored per user, see useDoc)
export const useHabitos = () => {
  const { HOY, hab } = useLife();
  const H = hab.doc.habitos;
  const hecho = (h, f) => Boolean(hab.doc.dias[h.id]?.[f]);
  const racha = (h) => {
    let n = 0;
    let d = new Date(HOY);
    if (!hecho(h, iso(d))) d = masDias(d, -1);
    while (hecho(h, iso(d))) {
      n++;
      d = masDias(d, -1);
    }
    return n;
  };
  return { H, hecho, racha };
};

const ICONOS = ["habitos", "pasos", "libro", "gota", "luna", "pesa", "telefono", "llama", "salud", "casa", "nota", "objetivos"];
const COLORES = [["coral", "Esmeralda"], ["azul", "Pino"], ["verde", "Lima"], ["violeta", "Violeta"], ["ambar", "Ámbar"], ["rosa", "Rosa"], ["cian", "Cian"]];

export const Habitos = () => {
  const { HOY, hab, avisar } = useLife();
  const { H, hecho, racha } = useHabitos();
  const dlg = useRef(null);
  const [nuevo, setNuevo] = useState({ nombre: "", icono: "habitos", color: "coral" });
  const [borrando, setBorrando] = useState(null); // id waiting for the second click
  const lunes = masDias(HOY, -((HOY.getDay() + 6) % 7));
  const hechosHoy = H.filter((h) => hecho(h, iso(HOY))).length;

  // Heat map: 26 weeks, Monday to Sunday, laid out in 7 rows
  const inicio = masDias(lunes, -25 * 7);
  const vals = [];
  for (let c = 0; c < 26; c++) {
    for (let r = 0; r < 7; r++) {
      const d = masDias(inicio, c * 7 + r);
      vals.push(d > HOY ? null : H.filter((h) => hecho(h, iso(d))).length / (H.length || 1));
    }
  }
  const porFila = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 26; c++) porFila.push(vals[c * 7 + r]);

  let hechosMes = 0, totalMes = 0;
  for (let i = 0; i < 30; i++) {
    const f = iso(masDias(HOY, -i));
    H.forEach((h) => { totalMes++; if (hecho(h, f)) hechosMes++; });
  }
  const mejor = H.map((h) => ({ h, r: racha(h) })).sort((a, b) => b.r - a.r)[0];

  const toca = (h, f) => {
    const ya = hecho(h, f);
    hab.editar((d) => {
      const dias = { ...(d.dias[h.id] || {}) };
      if (ya) delete dias[f];
      else dias[f] = 1;
      return { ...d, dias: { ...d.dias, [h.id]: dias } };
    });
    if (!ya) avisar(`${h.nombre}: apuntado`);
  };
  const crea = (ev) => {
    ev.preventDefault();
    const nombre = nuevo.nombre.trim();
    if (!nombre) return;
    hab.editar((d) => ({ ...d, habitos: [...d.habitos, { id: "h" + Date.now().toString(36), nombre, icono: nuevo.icono, color: nuevo.color }] }));
    dlg.current.close();
    avisar("Hábito creado");
  };
  const borra = (h) => {
    if (borrando !== h.id) {
      setBorrando(h.id);
      setTimeout(() => setBorrando((x) => (x === h.id ? null : x)), 3000);
      return;
    }
    hab.editar((d) => {
      const dias = { ...d.dias };
      delete dias[h.id];
      return { ...d, habitos: d.habitos.filter((x) => x.id !== h.id), dias };
    });
    setBorrando(null);
    avisar("Hábito borrado");
  };
  const abre = () => {
    setNuevo({ nombre: "", icono: "habitos", color: "coral" });
    dlg.current.showModal();
  };

  return (
    <Tarjeta id="habitos" className="t-habitos">
      <Cabecera icono="habitos" titulo="Hábitos">
        {H.length > 0 && <Chip cls={hechosHoy === H.length ? "chip-bien" : ""}>{hechosHoy} de {H.length} hoy</Chip>}
        <button className="boton boton-fuerte" onClick={abre}><Ico n="mas" />Hábito</button>
      </Cabecera>
      {H.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="habitos" />
          <p><b>Aún no tienes hábitos.</b> Crea el primero y marca cada día que lo cumplas: verás tu racha y tu mapa de las últimas semanas.</p>
          <button className="boton boton-suave" onClick={abre}><Ico n="mas" />Crear mi primer hábito</button>
        </div>
      ) : (
        <>
          <div className="hab-tabla">
            <div className="hab-fila hab-cab">
              <span />
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const d = masDias(lunes, i);
                return <small key={i} className={iso(d) === iso(HOY) ? "hoy" : ""}>{DIAS_C[d.getDay()]}</small>;
              })}
              <small>Racha</small>
            </div>
            {H.map((h, k) => (
              <div key={h.id} className="hab-fila" style={{ "--i": k, "--c": colorVar(h.color) }}>
                <span className="hab-nombre">
                  <i><Ico n={h.icono} /></i>
                  <span className="hab-titulo">{h.nombre}</span>
                  <button className={`hab-borrar ${borrando === h.id ? "seguro" : ""}`} onClick={() => borra(h)} title="Borrar este hábito" aria-label={`Borrar ${h.nombre}`}>
                    {borrando === h.id ? "¿Borrar?" : "×"}
                  </button>
                </span>
                {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                  const d = masDias(lunes, i);
                  const f = iso(d);
                  return (
                    <button
                      key={i}
                      className={`hab-celda ${hecho(h, f) ? "si" : ""} ${f === iso(HOY) ? "hoy" : ""}`}
                      disabled={d > HOY}
                      onClick={() => toca(h, f)}
                      aria-label={`${h.nombre}, ${DIAS[d.getDay()]}`}
                    >
                      <Ico n="check" />
                    </button>
                  );
                })}
                <span className="hab-racha"><Ico n="llama" />{racha(h)}</span>
              </div>
            ))}
          </div>
          <div className="hab-pie">
            <div className="hab-calor"><small>Últimas 26 semanas</small><Calor valores={porFila} color="var(--verde)" /></div>
            <div className="hab-cifras">
              <div><small>Cumplido en 30 días</small><strong>{Math.round((hechosMes / totalMes) * 100)} %</strong></div>
              <div><small>Racha más larga ahora</small><strong>{mejor.r} <span>días</span></strong><em>{mejor.h.nombre}</em></div>
            </div>
          </div>
        </>
      )}

      <dialog className="modal" ref={dlg}>
        <form method="dialog" onSubmit={crea}>
          <h3>Nuevo hábito</h3>
          <label>¿Qué quieres cumplir cada día?
            <input value={nuevo.nombre} onChange={(e) => { const v = e.target.value; setNuevo((n) => ({ ...n, nombre: v })); }} required maxLength={40} placeholder="Leer 20 minutos" autoComplete="off" />
          </label>
          <div className="hab-opciones">
            <span>Icono</span>
            <div className="hab-iconos">
              {ICONOS.map((n) => (
                <button type="button" key={n} className={nuevo.icono === n ? "sel" : ""} onClick={() => setNuevo((x) => ({ ...x, icono: n }))} aria-label={n} aria-pressed={nuevo.icono === n}><Ico n={n} /></button>
              ))}
            </div>
            <span>Color</span>
            <div className="hab-colores">
              {COLORES.map(([v, t]) => (
                <button type="button" key={v} className={nuevo.color === v ? "sel" : ""} style={{ "--c": colorVar(v) }} onClick={() => setNuevo((x) => ({ ...x, color: v }))} title={t} aria-label={t} aria-pressed={nuevo.color === v} />
              ))}
            </div>
          </div>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={() => dlg.current.close()}>Cancelar</button>
            <button type="submit" className="boton boton-fuerte">Crear</button>
          </div>
        </form>
      </dialog>
    </Tarjeta>
  );
};

const SUENO_META = 7.5;
const PASOS_META = 8000;

export const Salud = () => {
  const { HOY, AHORA, eventos, salud } = useLife();
  const dias = salud.dias;
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  const coma = (n) => String(n).replace(".", ",");
  const cita = eventos.find((e) => e.calendario === "salud" && e.ini >= AHORA && !/gimnasio/i.test(e.titulo));

  if (!dias.length) {
    return (
      <Tarjeta id="salud" className="t-salud">
        <Cabecera icono="salud" titulo="Salud" />
        <div className="hab-vacio">
          <Ico n="salud" />
          <p><b>Conecta Apple Salud.</b> Un atajo de tu iPhone envía cada día tus pasos, tu sueño y tu peso, y aquí verás tu semana y tu evolución.</p>
          <button className="boton boton-suave" onClick={() => salud.setDlg(true)}><Ico n="enlace" />{salud.conectado ? "Ver cómo se conecta" : "Conectar Apple Salud"}</button>
        </div>
      </Tarjeta>
    );
  }

  // Last 14 nights (the night that ends on each day) and last 30 days of weight
  const noches = Array.from({ length: 14 }, (_, i) => {
    const f = iso(masDias(HOY, i - 13));
    return { fecha: f, horas: Number(porFecha.get(f)?.sueno_horas ?? 0) };
  });
  const ultimas7 = noches.slice(-7).filter((n) => n.horas > 0);
  const medio = ultimas7.length ? ultimas7.reduce((s, n) => s + n.horas, 0) / ultimas7.length : null;
  const pesos = dias.filter((d) => d.peso_kg != null && d.fecha >= iso(masDias(HOY, -30))).map((d) => ({ fecha: d.fecha, kg: Number(d.peso_kg) }));
  const pesoHoy = pesos.length ? pesos[pesos.length - 1].kg : null;
  const delta = pesos.length > 1 ? pesoHoy - pesos[0].kg : null;
  const pa = pesos.length > 1 ? area(pesos.map((p) => ({ x: Math.max(0, Math.min(1, diasEntre(masDias(HOY, -30), desdeIso(p.fecha)) / 30)), y: p.kg })), { ancho: 300, alto: 70, color: "var(--violeta)", id: "peso" }) : null;
  const pasosHoy = Number(porFecha.get(iso(HOY))?.pasos ?? 0);
  const ultima = dias[dias.length - 1];
  const hh = medio === null ? null : Math.floor(medio);
  const mm = medio === null ? null : Math.round((medio - hh) * 60);

  return (
    <Tarjeta id="salud" className="t-salud">
      <Cabecera icono="salud" titulo="Salud">
        <Chip>Apple Salud · {cuando(diasEntre(HOY, desdeIso(ultima.fecha)), HOY)}</Chip>
        <button className="boton-icono" onClick={() => salud.setDlg(true)} title="Ajustes de Apple Salud" aria-label="Ajustes de Apple Salud"><Ico n="enlace" /></button>
      </Cabecera>
      <div className="salud-tres">
        <div className="mini">
          <small><Ico n="luna" />Sueño medio</small>
          {medio === null ? <strong>—</strong> : <strong>{hh}<span>h</span> {String(mm).padStart(2, "0")}</strong>}
          <em>{medio === null ? "Sin datos esta semana" : medio >= SUENO_META ? `Bien · meta ${coma(SUENO_META)} h` : `Te faltan ${Math.round((SUENO_META - medio) * 60)} min`}</em>
        </div>
        <div className="mini mini-anillo">
          <small><Ico n="pasos" />Pasos hoy</small>
          <div className="mini-fila">
            <Anillo valor={pasosHoy / PASOS_META} tam={40} grosor={5} color="var(--verde)" />
            <div><strong><Cuenta valor={pasosHoy} /></strong></div>
          </div>
          <em>de {num(PASOS_META)}</em>
        </div>
        <div className="mini">
          <small><Ico n="salud" />Peso</small>
          {pesoHoy === null ? <strong>—</strong> : <strong>{coma(pesoHoy)}<span>kg</span></strong>}
          <em className={delta !== null && delta <= 0 ? "bien" : ""}>{delta === null ? "Sin datos de peso" : `${delta > 0 ? "+" : ""}${coma(delta.toFixed(1))} kg en 30 días`}</em>
        </div>
      </div>
      <div className="salud-graf">
        <div><small>Últimas 14 noches</small><Barras datos={noches.map((x) => ({ valor: x.horas, clase: x.horas >= SUENO_META ? "bien" : "", titulo: x.horas ? x.horas + " h" : "sin datos" }))} alto={150} meta={SUENO_META} max={9} /></div>
        <div><small>Peso, 30 días</small><div className="peso-graf">{pa ? pa.svg() : <p className="nota-pie" style={{ marginTop: 0 }}>Hacen falta al menos dos pesos para dibujar la línea.</p>}</div></div>
      </div>
      {cita && (
        <div className="cita" style={{ "--c": "var(--violeta)" }}>
          <Ico n="calendario" />
          <span>Próxima cita: <b>{cita.titulo}</b>, {cuando(diasEntre(HOY, cita.ini), HOY)} a las {hm(cita.ini)}{cita.lugar ? " · " + cita.lugar : ""}</span>
        </div>
      )}
    </Tarjeta>
  );
};
