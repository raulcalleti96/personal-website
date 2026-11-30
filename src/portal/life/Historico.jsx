import { useMemo, useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { libroMayor, resumenAnio } from "./finance";
import { extraerCuentaPersonal, fusionaBanco, parseCsv } from "./bankParse";
import { Cabecera, Ico, MESES, MESES_C, cap, desdeIso, eur, fechaCorta } from "./util.jsx";

const Delta = ({ ahora, antes, malSiSube = false, de = "año" }) => {
  if (antes === null || antes === undefined || antes === 0) return null;
  const d = ahora - antes;
  const subio = d > 0;
  const bien = malSiSube ? !subio : subio;
  return <em className={bien ? "bien" : "mal"}>{subio ? "▲" : "▼"} {eur(Math.abs(d))} frente al {de} anterior</em>;
};

const Kpi = ({ titulo, valor, pie, tono }) => (
  <div className="mini hist-kpi">
    <small>{titulo}</small>
    <strong className={tono || ""}>{valor}</strong>
    {pie}
  </div>
);

// History of money in and out: by year, or one month at a time
const Historico = () => {
  const { fin, HOY, editarFin, avisar } = useLife();
  const [conPrevisto, setConPrevisto] = useState(false);
  const [mes, setMes] = useState(null); // null = whole year, 0-11 = that month
  const [verTodos, setVerTodos] = useState(false);
  const fichero = useRef(null);
  const libro = useMemo(() => (fin ? libroMayor(fin) : []), [fin]);
  const anios = useMemo(() => [...new Set(libro.map((x) => Number(x.fecha.slice(0, 4))).concat(HOY.getFullYear()))].sort((a, b) => a - b), [libro, HOY]);
  const [anio, setAnio] = useState(HOY.getFullYear());

  if (!fin) {
    return (
      <Tarjeta id="historico" className="t-historico">
        <Cabecera icono="historico" titulo="Histórico" />
        <p className="tarea-vacio">Importa tu plan de finanzas (abajo del todo, «Importar plan de finanzas») para ver tu histórico por años.</p>
      </Tarjeta>
    );
  }

  const importa = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    try {
      const movs = extraerCuentaPersonal(parseCsv(await f.text()));
      if (!movs || !movs.length) throw new Error("vacío");
      const { banco, anadidos } = fusionaBanco(fin.banco, movs);
      editarFin((d) => ({ ...d, banco }));
      avisar(anadidos ? `Extracto importado: ${anadidos} movimientos nuevos` : "Ese extracto ya estaba importado");
    } catch {
      avisar("No reconozco ese archivo: sube el extracto anual de Revolut en CSV");
    }
  };

  const r = resumenAnio(libro, anio, conPrevisto, mes);
  // what to compare with: the same period one step back
  const mesAnt = mes === null ? null : mes === 0 ? 11 : mes - 1;
  const anioAnt = mes === 0 ? anio - 1 : anio;
  const antes = mes === null ? resumenAnio(libro, anio - 1, conPrevisto) : resumenAnio(libro, anioAnt, conPrevisto, mesAnt);
  const hayAntes = antes.n > 0;
  const de = mes === null ? "año" : "mes";
  const mesesConDatos = resumenAnio(libro, anio, conPrevisto).meses;
  const serie = mes === null ? r.meses : r.dias;
  const maxSerie = Math.max(1, ...serie.flatMap((m) => [m.ing, m.gas]));
  const maxTipo = Math.max(1, ...r.porTipo.map((t) => t.total));
  const maxConc = Math.max(1, ...r.conceptos.map((t) => t.total));
  const todos = anios.map((a) => ({ a, ...resumenAnio(libro, a, conPrevisto) })).filter((x) => x.n > 0);
  const titulo = mes === null ? `Histórico ${anio}` : `Histórico · ${MESES[mes]} ${anio}`;
  const lista = verTodos ? r.lista : r.lista.slice(0, 40);

  return (
    <Tarjeta id="historico" className="t-historico">
      <Cabecera icono="historico" titulo={titulo}>
        <div className="t-acciones">
          <div className="segmento" role="tablist" aria-label="Qué contar">
            <button role="tab" aria-selected={!conPrevisto} onClick={() => setConPrevisto(false)}>Real</button>
            <button role="tab" aria-selected={conPrevisto} onClick={() => setConPrevisto(true)}>Con lo previsto</button>
          </div>
          <div className="segmento" role="tablist" aria-label="Año">
            {anios.map((a) => <button key={a} role="tab" aria-selected={anio === a} onClick={() => { setAnio(a); setMes(null); }}>{a}</button>)}
          </div>
        </div>
      </Cabecera>

      <div className="hist-meses-sel" role="tablist" aria-label="Mes">
        <button role="tab" aria-selected={mes === null} onClick={() => setMes(null)}>Año</button>
        {MESES_C.map((m, i) => {
          const hay = mesesConDatos[i].ing + mesesConDatos[i].gas > 0;
          return <button key={m} role="tab" aria-selected={mes === i} disabled={!hay} onClick={() => setMes(i)}>{cap(m)}</button>;
        })}
      </div>

      {r.n === 0 ? (
        <p className="tarea-vacio">
          {conPrevisto ? `No hay movimientos en ${mes === null ? anio : `${MESES[mes]} de ${anio}`}.` : `Aún no hay movimientos reales en ${mes === null ? anio : `${MESES[mes]} de ${anio}`}. Importa tu extracto, marca como pagadas tus líneas o apunta gastos e ingresos, o mira «Con lo previsto».`}
        </p>
      ) : (
        <>
          <div className="hist-kpis">
            <Kpi titulo="Ingresos" valor={eur(r.ingresos)} tono="pos" pie={hayAntes ? <Delta ahora={r.ingresos} antes={antes.ingresos} de={de} /> : <em>{r.maxIngreso ? `Mayor: ${r.maxIngreso.concepto.slice(0, 28)}` : ""}</em>} />
            <Kpi titulo="Gastos" valor={eur(r.gastos)} pie={hayAntes ? <Delta ahora={r.gastos} antes={antes.gastos} malSiSube de={de} /> : null} />
            <Kpi titulo="Balance" valor={`${r.balance > 0 ? "+" : ""}${eur(r.balance)}`} tono={r.balance >= 0 ? "pos" : "neg"} pie={r.ahorro !== null ? <em>{Math.round(r.ahorro * 100)} % de lo que ingresas</em> : null} />
            <Kpi titulo="Gasto máximo" valor={r.maxGasto ? eur(r.maxGasto.importe, true) : "—"} pie={r.maxGasto ? <em>{r.maxGasto.concepto.slice(0, 28)} · {fechaCorta(desdeIso(r.maxGasto.fecha))}</em> : null} />
            {mes === null ? (
              <>
                <Kpi titulo="Gasto medio al mes" valor={eur(r.mediaMes)} pie={<em>en los meses con gasto</em>} />
                <Kpi titulo="Mes de más gasto" valor={r.peorMes ? cap(MESES[r.peorMes.i]) : "—"} pie={r.peorMes ? <em>{eur(r.peorMes.gas)}</em> : null} />
              </>
            ) : (
              <>
                <Kpi titulo="Gasto medio al día" valor={eur(r.mediaDia, true)} pie={<em>sobre los {r.dias.length} días del mes</em>} />
                <Kpi titulo="Día de más gasto" valor={r.peorDia ? `${r.peorDia.i + 1} de ${MESES[mes]}` : "—"} pie={r.peorDia ? <em>{eur(r.peorDia.gas)}</em> : null} />
              </>
            )}
            <Kpi titulo="Movimientos" valor={String(r.n)} pie={<em>{conPrevisto ? "reales y previstos" : "reales"}</em>} />
            {r.maxIngreso && <Kpi titulo="Ingreso máximo" valor={eur(r.maxIngreso.importe, true)} tono="pos" pie={<em>{r.maxIngreso.concepto.slice(0, 28)}</em>} />}
          </div>
          {r.traspasos.n > 0 && (
            <p className="nota-pie" style={{ marginTop: -8, marginBottom: 14 }}>
              No cuentan como ingreso ni gasto <b>{r.traspasos.n} traspasos propios</b> (a tus pockets, inversión u otras cuentas tuyas): {r.traspasos.total > 0 ? "+" : ""}{eur(r.traspasos.total)} en total.
            </p>
          )}

          <div className={`hist-meses ${mes === null ? "" : "por-dias"}`} aria-label="Ingresos y gastos">
            {serie.map((m, i) => (
              <div key={i} className="hist-mes">
                <div className="hist-barras">
                  <span className="ing" style={{ height: `${(m.ing / maxSerie) * 100}%` }} title={`Ingresos ${eur(m.ing)}`} />
                  <span className="gas" style={{ height: `${(m.gas / maxSerie) * 100}%` }} title={`Gastos ${eur(m.gas)}`} />
                </div>
                <small>{mes === null ? MESES_C[i] : i + 1}</small>
              </div>
            ))}
          </div>
          <div className="leyenda"><span><i style={{ background: "var(--verde)" }} />Ingresos</span><span><i style={{ background: "var(--coral)" }} />Gastos</span></div>

          <div className="hist-pie">
            <div>
              <h3 className="hist-h">Gasto por tipo</h3>
              <ul className="categorias">
                {r.porTipo.map((t, i) => (
                  <li key={t.tipo} style={{ "--i": i }}>
                    <div><span>{t.tipo}</span><b>{eur(t.total)} <small>{Math.round((t.total / r.gastos) * 100)} %</small></b></div>
                    <div className="barra fina"><span style={{ "--p": t.total / maxTipo, background: "var(--coral)" }} /></div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="hist-h">Dónde más gastas</h3>
              <ul className="categorias">
                {r.conceptos.map((t, i) => (
                  <li key={t.nombre} style={{ "--i": i }}>
                    <div><span>{t.nombre}</span><b>{eur(t.total)}</b></div>
                    <div className="barra fina"><span style={{ "--p": t.total / maxConc, background: "var(--azul)" }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="hist-pie">
            <div className="movimientos">
              <h3 className="hist-h">Los 5 gastos más grandes</h3>
              <ul>
                {r.top.map((g) => (
                  <li key={g.id}><span>{g.concepto.slice(0, 40)}<small>{fechaCorta(desdeIso(g.fecha))}{g.real ? "" : " · previsto"}</small></span><b>−{eur(g.importe, true)}</b></li>
                ))}
              </ul>
            </div>
            <div className="movimientos">
              <h3 className="hist-h">Ingresos por tipo</h3>
              <ul>
                {r.ingresosPorTipo.map((t) => <li key={t.tipo}><span>{t.tipo}</span><b style={{ color: "var(--verde)" }}>+{eur(t.total)}</b></li>)}
              </ul>
            </div>
          </div>

          {mes !== null && (
            <div className="hist-lista">
              <h3 className="hist-h">Todos los movimientos de {MESES[mes]}</h3>
              <ul>
                {lista.map((x) => (
                  <li key={x.id} className={x.interno ? "interno" : ""}>
                    <span className="hl-fecha">{fechaCorta(desdeIso(x.fecha))}</span>
                    <span className="hl-texto">{x.concepto.slice(0, 48)}<small>{x.tipo}{x.real ? "" : " · previsto"}</small></span>
                    <b className={x.interno ? "" : x.ingreso ? "pos" : ""}>{x.ingreso ? "+" : "−"}{eur(x.importe, true)}</b>
                  </li>
                ))}
              </ul>
              {r.lista.length > 40 && <button className="enlace" onClick={() => setVerTodos((v) => !v)}>{verTodos ? "Ver menos" : `Ver los ${r.lista.length} movimientos`}</button>}
            </div>
          )}
        </>
      )}

      {todos.length > 0 && (
        <div className="colchon-tabla" style={{ marginTop: 22 }}>
          <h3 className="hist-h">Todos los años</h3>
          <div className="colchon-fila colchon-cab"><span>Año</span><span>Ingresos</span><span>Gastos</span><span>Balance</span><span>Gasto máx.</span></div>
          {todos.map((x) => (
            <div key={x.a} className="colchon-fila" onClick={() => { setAnio(x.a); setMes(null); }} style={{ cursor: "pointer" }}>
              <span>{x.a}</span>
              <span>{eur(x.ingresos)}</span>
              <span>{eur(x.gastos)}</span>
              <strong className={x.balance < 0 ? "mal" : ""}>{x.balance > 0 ? "+" : ""}{eur(x.balance)}</strong>
              <span>{x.maxGasto ? eur(x.maxGasto.importe) : "—"}</span>
            </div>
          ))}
        </div>
      )}

      <div className="hist-import">
        <input ref={fichero} type="file" accept=".csv,text/csv" hidden onChange={importa} />
        <button className="boton boton-suave" onClick={() => fichero.current?.click()}><Ico n="mas" />Importar extracto del banco (CSV de Revolut)</button>
        <p className="nota-pie" style={{ margin: 0 }}>
          {fin.banco ? <>Extracto cargado: <b>{fechaCorta(desdeIso(fin.banco.desde))} {desdeIso(fin.banco.desde).getFullYear()}</b> – <b>{fechaCorta(desdeIso(fin.banco.hasta))} {desdeIso(fin.banco.hasta).getFullYear()}</b> · {fin.banco.movs.length} movimientos. Después de esa fecha cuenta tu plan y lo que apuntes a mano. </> : "Aún no hay extracto cargado. "}
          Sube de nuevo el extracto cuando quieras actualizarlo: no duplica lo ya importado.
        </p>
      </div>
    </Tarjeta>
  );
};

export default Historico;
