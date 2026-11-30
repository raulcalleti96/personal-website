import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta, Cuenta } from "./Tarjeta";
import { Anillo, area } from "./charts";
import {
  cicloActual, colchonFilas, conLinea, devolucionesResumen, efecto, esIngreso, gastosDelCiclo, pagado, paraVivirPrevisto,
  planFilas, pocketViaje, porFecha, porGrupo, quedaCiclo, saldos, totalesMovimientos,
} from "./finance";
import { Cabecera, Chip, Ico, MESES_C, colorVar, desdeIso, diasEntre, eur, fechaCorta, iso } from "./util.jsx";

const fechaTxt = (l) => (l.fecha ? (l.aprox ? "~" : "") + fechaCorta(desdeIso(l.fecha)) : "¿?");
const nom = (fin, k) => (fin.etiquetas && fin.etiquetas[k]) || (k === "raquel" ? "Persona" : "Cuenta conjunta");
const coma = (n) => String(n).replace(".", ",");

// ── Dinero del ciclo ───────────────────────────────────
export const FinDinero = ({ detalle = false }) => {
  const { fin, HOY, editarFin, avisar } = useLife();
  const dlgGasto = useRef(null);
  const [edit, setEdit] = useState(null); // line being edited
  const dlgReal = useRef(null);

  const m = cicloActual(fin, HOY);
  const gastos = gastosDelCiclo(fin, m);
  const { gastado, ingresado } = totalesMovimientos(fin, m);
  const queda = quedaCiclo(fin, m);
  const [tipoMov, setTipoMov] = useState("gasto"); // what the dialog is adding
  const previsto = paraVivirPrevisto(m);
  const hoyIso = iso(HOY);
  const hasta = desdeIso(m.hasta);
  const diasQuedan = Math.max(1, diasEntre(HOY < desdeIso(m.desde) ? desdeIso(m.desde) : HOY, hasta) + 1);
  const dif = queda - fin.media;

  // Balance curve across the cycle
  const pts = saldos(m, gastos);
  const ini = desdeIso(m.desde);
  const span = Math.max(1, diasEntre(ini, hasta));
  const puntos = pts.map((p) => ({ x: Math.min(1, Math.max(0, diasEntre(ini, desdeIso(p.fecha)) / span)), y: Math.max(0, p.saldo) }));
  const maxY = Math.max(...pts.map((p) => p.saldo), 1) * 1.05;
  const a = puntos.length > 1 ? area(puntos, { ancho: 600, alto: 170, min: 0, max: maxY, color: "var(--coral)", id: "fin" }) : null;
  const xHoy = a ? a.px(Math.min(1, Math.max(0, diasEntre(ini, HOY) / span))) : 0;

  const grupos = porGrupo(m);
  const movs = [
    ...m.lineas.filter(pagado).map((l) => ({ id: l.id, fecha: l.fecha || m.desde, concepto: l.concepto, importe: efecto(l), color: l.tipo === "Ingreso" ? "verde" : "gris" })),
    ...gastos.map((g) => ({ id: g.id, fecha: g.fecha, concepto: g.concepto, importe: esIngreso(g) ? g.importe : -g.importe, color: esIngreso(g) ? "verde" : "coral", propio: true })),
  ].sort((x, y) => y.fecha.localeCompare(x.fecha));

  const abreMov = (tipo) => {
    setTipoMov(tipo);
    const dlg = dlgGasto.current;
    dlg.querySelector("form").reset();
    dlg.querySelector('[name="fecha"]').value = hoyIso;
    dlg.showModal();
  };
  const guardarMov = (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const importe = parseFloat(String(f.get("importe")).replace(/\./g, "").replace(",", "."));
    if (!(importe > 0)) return avisar("Pon un importe, por ejemplo 24,90");
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("fecha"))) ? String(f.get("fecha")) : hoyIso;
    const ingreso = tipoMov === "ingreso";
    editarFin((d) => ({
      ...d,
      gastos: [...(d.gastos || []), { id: "g" + Date.now(), fecha, tipo: tipoMov, concepto: String(f.get("concepto")).trim() || (ingreso ? "Ingreso" : "Gasto"), importe }],
    }));
    dlgGasto.current.close();
    avisar(`${ingreso ? "Ingreso" : "Gasto"} apuntado: ${eur(importe, true)}`);
  };
  const quitaMov = (id) => editarFin((d) => ({ ...d, gastos: (d.gastos || []).filter((g) => g.id !== id) }));
  const abrirReal = (l) => {
    setEdit(l);
    setTimeout(() => dlgReal.current?.showModal(), 0);
  };
  const guardarReal = (ev, quitar = false) => {
    ev.preventDefault();
    if (quitar) editarFin((d) => conLinea(d, edit.id, (l) => ({ ...l, real: null })));
    else {
      const v = parseFloat(String(new FormData(ev.target.form || ev.target).get("real")).replace(/\./g, "").replace(",", "."));
      if (!(v >= 0)) return avisar("Pon un importe, por ejemplo 173,50");
      editarFin((d) => conLinea(d, edit.id, (l) => ({ ...l, real: Math.abs(v) })));
    }
    dlgReal.current.close();
  };
  const alternar = (l) => editarFin((d) => conLinea(d, l.id, (x) => ({ ...x, real: x.real == null ? x.importe : null })));

  return (
    <Tarjeta id="dinero" className="t-dinero">
      <Cabecera icono="dinero" titulo={`Dinero · ${m.nombre.toLowerCase()}`}>
        <div className="t-acciones">
          <Link to="/clients/life/historico" className="boton boton-suave"><Ico n="historico" />Histórico</Link>
          <button className="boton boton-suave" onClick={() => abreMov("ingreso")}><Ico n="mas" />Ingreso</button>
          <button className="boton boton-fuerte" onClick={() => abreMov("gasto")}><Ico n="mas" />Gasto</button>
        </div>
      </Cabecera>
      <div className="dinero-cima">
        <div className="dinero-grande">
          <p><strong><Cuenta valor={queda} fmt="eur" /></strong><span>para vivir hasta el {fechaCorta(hasta)}</span></p>
          <p className="dinero-sub">
            {queda >= 0
              ? <>Son <b>{eur(queda / diasQuedan)} al día</b> durante {diasQuedan} {diasQuedan === 1 ? "día" : "días"}.</>
              : <>Te has pasado <b>{eur(-queda)}</b> de lo previsto.</>}
          </p>
          <div className="dinero-chips">
            <Chip cls={dif >= 0 ? "chip-bien" : "chip-mal"}><Ico n={dif >= 0 ? "subida" : "bajada"} />{eur(Math.abs(dif))} {dif >= 0 ? "por encima" : "por debajo"} de tu media ({eur(fin.media)})</Chip>
            <Chip>Previsto: {eur(previsto)}</Chip>
            {gastado > 0 && <Chip>Gastado día a día: {eur(gastado, true)}</Chip>}
            {ingresado > 0 && <Chip cls="chip-bien">Ingresos extra: +{eur(ingresado, true)}</Chip>}
          </div>
        </div>
        <div className="dinero-graf">
          {a ? a.svg(
            <>
              <line x1={xHoy} x2={xHoy} y1="0" y2="170" className="linea-presupuesto" />
              <circle cx={xHoy} cy={a.py(Math.max(0, pts.filter((p) => p.fecha <= hoyIso).slice(-1)[0]?.saldo ?? pts[0].saldo))} r="5" className="punto-hoy" />
            </>,
          ) : null}
          <div className="dinero-ejes"><span>{fechaCorta(ini)}</span><span>Saldo del ciclo, día a día</span><span>{fechaCorta(hasta)}</span></div>
        </div>
      </div>
      <div className="dinero-pie">
        <ul className="categorias">
          {grupos.map((g, i) => {
            const p = g.previsto ? g.hecho / g.previsto : 0;
            return (
              <li key={g.nombre} style={{ "--i": i }}>
                <div><span><i style={{ background: colorVar(g.color) }} />{g.nombre}</span><b>{eur(g.hecho)} <small>/ {eur(g.previsto)}</small></b></div>
                <div className="barra fina"><span style={{ "--p": Math.min(1, p), background: colorVar(g.color) }} /></div>
              </li>
            );
          })}
        </ul>
        <div className="movimientos">
          <h3>Últimos movimientos</h3>
          <ul>
            {(detalle ? movs : movs.slice(0, 5)).map((g) => (
              <li key={g.id}>
                <span><i style={{ background: colorVar(g.color) }} />{g.concepto}<small>{fechaCorta(desdeIso(g.fecha))}</small></span>
                <b style={g.importe > 0 ? { color: "var(--verde)" } : undefined}>
                  {g.propio && <button className="mov-quitar" onClick={() => quitaMov(g.id)} title="Quitar este movimiento" aria-label={`Quitar ${g.concepto}`}>×</button>}
                  {g.importe > 0 ? "+" : "−"}{eur(Math.abs(g.importe), true)}
                </b>
              </li>
            ))}
            {!movs.length && <li><span>Aún no hay movimientos apuntados</span></li>}
          </ul>
        </div>
      </div>

      {detalle && (
        <div className="fin-tabla">
          <h3>Todo el ciclo ({m.ciclo.replace("Ciclo del ", "del ")})</h3>
          <div className="fin-fila fin-cab"><span /><span>Fecha</span><span>Concepto</span><span>Tipo</span><span>Previsto</span><span>Real</span></div>
          {[...m.lineas].sort(porFecha).map((l) => (
            <div key={l.id} className={`fin-fila ${pagado(l) ? "hecho" : ""}`}>
              <button className={`boton-check ${pagado(l) ? "si" : ""}`} onClick={() => alternar(l)} aria-label={pagado(l) ? "Marcar como pendiente" : "Marcar como pagado"}><Ico n="check" /></button>
              <span className="fin-fecha">{fechaTxt(l)}</span>
              <span>{l.concepto}</span>
              <span className="fin-tipo">{l.tipo}</span>
              <span>{l.tipo === "Ingreso" ? "+" : "−"}{eur(l.importe, true)}</span>
              <button className="fin-real" onClick={() => abrirReal(l)} title="Poner el importe real">{pagado(l) ? eur(l.real, true) : "—"}</button>
            </div>
          ))}
          {m.notas.map((n) => <p key={n} className="nota-pie">{n}</p>)}
        </div>
      )}

      <dialog className="modal" ref={dlgGasto}>
        <form method="dialog" onSubmit={guardarMov}>
          <h3>{tipoMov === "ingreso" ? "Nuevo ingreso" : "Nuevo gasto"}</h3>
          <div className="segmento" role="tablist" style={{ marginBottom: 14 }}>
            <button type="button" role="tab" aria-selected={tipoMov === "gasto"} onClick={() => setTipoMov("gasto")}>Gasto</button>
            <button type="button" role="tab" aria-selected={tipoMov === "ingreso"} onClick={() => setTipoMov("ingreso")}>Ingreso</button>
          </div>
          <label>Concepto<input name="concepto" required placeholder={tipoMov === "ingreso" ? "Bizum, devolución, venta…" : "Comida, café…"} autoComplete="off" /></label>
          <label>Importe (€)<input name="importe" required inputMode="decimal" placeholder="24,90" autoComplete="off" /></label>
          <label>Fecha<input name="fecha" type="date" /></label>
          <p className="nota-pie" style={{ marginTop: 0, marginBottom: 12 }}>
            {tipoMov === "ingreso" ? "Suma a lo que te queda para vivir este ciclo." : "Resta de lo que te queda para vivir este ciclo."}
          </p>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={() => dlgGasto.current.close()}>Cancelar</button>
            <button type="submit" className="boton boton-fuerte">Guardar</button>
          </div>
        </form>
      </dialog>
      <dialog className="modal" ref={dlgReal} onClose={() => setEdit(null)}>
        <form method="dialog" onSubmit={(e) => guardarReal(e)}>
          <h3>Importe real</h3>
          {edit && <p className="nota-pie" style={{ marginTop: 0, marginBottom: 12 }}>{edit.concepto} · previsto {eur(edit.importe, true)}</p>}
          <label>Lo que ha salido de verdad (€)<input name="real" required inputMode="decimal" defaultValue={edit && edit.real != null ? coma(edit.real) : edit ? coma(edit.importe) : ""} key={edit?.id} autoComplete="off" /></label>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={(e) => guardarReal(e, true)}>Dejar pendiente</button>
            <button type="submit" className="boton boton-fuerte">Guardar</button>
          </div>
        </form>
      </dialog>
    </Tarjeta>
  );
};

// ── Plan de diciembre a junio ──────────────────────────
export const Plan = () => {
  const { fin, HOY } = useLife();
  const filas = planFilas(fin, HOY);
  const media = fin.media;
  const tope = Math.max(media * 1.1, ...filas.map((f) => f.paraVivir));
  const prom = filas.reduce((s, f) => s + f.paraVivir, 0) / (filas.length * 30);
  return (
    <Tarjeta id="plan" className="t-plan">
      <Cabecera icono="plan" titulo={`Plan · ${filas[0].mes.slice(0, 3).toLowerCase()} – ${filas[filas.length - 1].mes.slice(0, 3).toLowerCase()}`}>
        <Chip><span className="marca-ritmo" />tu media: {eur(media)}</Chip>
      </Cabecera>
      <ul className="plan-lista">
        {filas.map((f, i) => (
          <li key={f.mes} className={f.actual ? "actual" : ""} style={{ "--i": i }}>
            <div className="plan-cab">
              <b>{f.mes}{f.actual && <em>ahora</em>}</b>
              <strong>{eur(f.paraVivir)} <small>· {eur(f.porDia, true)}/día</small></strong>
            </div>
            <div className="obj-barra" style={{ "--c": f.paraVivir >= media ? "var(--verde)" : "var(--coral)" }}>
              <span style={{ "--p": Math.max(0, f.paraVivir) / tope }} /><i style={{ left: `${(media / tope) * 100}%` }} />
            </div>
            <p className="plan-nota">{f.reposicion > 0 && <Chip>Reposición {eur(f.reposicion, true)}</Chip>} {f.nota}</p>
          </li>
        ))}
      </ul>
      <p className="nota-pie">Media del plan: <b>{eur(prom, true)} al día</b> · tu media histórica: <b>{eur(media / 30, true)}</b>.</p>
    </Tarjeta>
  );
};

// ── Devoluciones ───────────────────────────────────────
export const Devoluciones = () => {
  const { fin, editarFin, avisar } = useLife();
  const r = devolucionesResumen(fin);
  const total = r.raquel.total + r.conjunta.total;
  const pend = total - r.raquel.pagado - r.conjunta.pagado;
  const siguiente = fin.devoluciones.find((x) => !x.hecho && x.raquel + x.conjunta > 0);
  const alternar = (mes) => {
    editarFin((d) => ({ ...d, devoluciones: d.devoluciones.map((x) => (x.mes === mes ? { ...x, hecho: !x.hecho } : x)) }));
    avisar("Apuntado");
  };
  const Bloque = ({ nombre, d, color }) => (
    <div className="dev-bloque">
      <Anillo valor={d.total ? d.pagado / d.total : 0} tam={64} grosor={7} color={colorVar(color)} centro={<text x="32" y="36" textAnchor="middle" className="anillo-texto">{Math.round((d.pagado / d.total) * 100)}%</text>} />
      <div><b>{nombre}</b><span>Quedan {eur(d.total - d.pagado, true)}</span><small>de {eur(d.total, true)}</small></div>
    </div>
  );
  return (
    <Tarjeta id="devoluciones" className="t-devoluciones">
      <Cabecera icono="devoluciones" titulo="Devoluciones"><Chip cls={pend > 0 ? "chip-aviso" : "chip-bien"}>{eur(pend, true)} por devolver</Chip></Cabecera>
      <div className="dev-resumen"><Bloque nombre={`A ${nom(fin, "raquel")}`} d={r.raquel} color="coral" /><Bloque nombre={`A ${nom(fin, "conjunta")}`} d={r.conjunta} color="azul" /></div>
      <ul className="dev-lista">
        {fin.devoluciones.map((x) => (
          <li key={x.mes} className={x.hecho ? "hecho" : x === siguiente ? "siguiente" : ""}>
            <span className="dev-mes">{x.mes}</span>
            <span className="dev-det">{x.raquel + x.conjunta > 0 ? `${nom(fin, "raquel")} ${eur(x.raquel, true)} · ${nom(fin, "conjunta")} ${eur(x.conjunta, true)}` : "Este mes no se devuelve"}</span>
            <strong>{eur(x.raquel + x.conjunta, true)}</strong>
            <button className={`boton-check ${x.hecho ? "si" : ""}`} onClick={() => alternar(x.mes)} aria-label={x.hecho ? "Marcar como pendiente" : "Marcar como devuelto"}><Ico n="check" /></button>
          </li>
        ))}
      </ul>
      {siguiente && <p className="nota-pie">Lo siguiente: <b>{siguiente.mes}</b>, {eur(siguiente.raquel + siguiente.conjunta, true)}.</p>}
    </Tarjeta>
  );
};

// ── Colchón ────────────────────────────────────────────
export const Colchon = () => {
  const { fin, HOY } = useLife();
  const filas = colchonFilas(fin, HOY);
  const fin6 = filas[filas.length - 1].acumulado;
  const pocket = pocketViaje(fin);
  const [meta1, meta2] = fin.objetivosColchon;
  const neg = (n) => (n < 0 ? "mal" : "");
  return (
    <Tarjeta id="colchon" className="t-colchon">
      <Cabecera icono="colchon" titulo="El colchón"><Chip>Metas: {eur(meta1)} y {eur(meta2)}</Chip></Cabecera>
      <div className="colchon-cima">
        {[meta1, meta2].map((meta) => (
          <div key={meta} className="mini">
            <small>{MESES_C[5]} · meta de {eur(meta)}</small>
            <strong>{eur(Math.max(0, fin6))}</strong>
            <div className="barra fina"><span style={{ "--p": Math.min(1, Math.max(0, fin6) / meta), background: "var(--verde)" }} /></div>
            <em>{fin6 >= meta ? "Conseguido" : `Te faltan ${eur(meta - Math.max(0, fin6))}`}</em>
          </div>
        ))}
        {pocket && (
          <div className="mini">
            <small>Pocket del viaje</small>
            <strong>{eur(pocket.puesto)}</strong>
            <div className="barra fina"><span style={{ "--p": pocket.puesto / pocket.total, background: "var(--cian)" }} /></div>
            <em>de {eur(pocket.total)} para Viena y Praga</em>
          </div>
        )}
      </div>
      <div className="colchon-tabla">
        <div className="colchon-fila colchon-cab"><span>Mes</span><span>Para vivir</span><span>Excedente</span><span>Extras</span><span>Acumulado</span></div>
        {filas.map((f) => (
          <div key={f.mes} className="colchon-fila">
            <span>{f.mes}</span>
            <span>{eur(f.paraVivir)}</span>
            <span className={neg(f.excedente)}>{f.excedente > 0 ? "+" : ""}{eur(f.excedente)}</span>
            <span>{f.arbitraje + f.extras > 0 ? "+" + eur(f.arbitraje + f.extras) : "—"}</span>
            <strong className={neg(f.acumulado)}>{eur(f.acumulado)}</strong>
          </div>
        ))}
      </div>
      <p className="nota-pie">Ahora mismo cuenta el arbitraje de FBCyL a {eur(filas[0].arbitraje)} al mes. Lo que no está en el presupuesto va a un Pocket y no se toca.</p>
      <ul className="colchon-fuentes">
        {fin.fuentes.map((x) => <li key={x.nombre}><b>{x.nombre}</b><span>{x.nota}</span></li>)}
      </ul>
    </Tarjeta>
  );
};
