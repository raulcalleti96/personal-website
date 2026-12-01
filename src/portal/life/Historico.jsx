import { useEffect, useMemo, useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { ciclosDeCobro, libroDeCuentas, libroMayor, resumenAnio, resumenRango, saldoDeFilas, saldoEn, sumaDias } from "./finance";
import { CategoriasDialog, CuentasDialog, ImportarDialog, MovDialog, colorCuenta } from "./CuentasUI";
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
  const { fin, HOY, editarFin, avisar, cuentasApi } = useLife();
  const { cuentas, movs, cargarMovs } = cuentasApi;
  const usaCuentas = Array.isArray(cuentas) && cuentas.length > 0;
  const [conPrevisto, setConPrevisto] = useState(false);
  const [modo, setModo] = useState(null); // "ciclos" (from each pay day) | "meses" (calendar); null = decide from the data
  const [mes, setMes] = useState(null); // calendar month 0-11, null = whole year
  const [cicloSel, setCicloSel] = useState(null); // index into `ciclos`, null = whole year
  const [verTodos, setVerTodos] = useState(false);
  const [selManual, setSelManual] = useState(null); // account ids shown; null = all of them
  const [dlg, setDlg] = useState(null); // "cuentas" | "categorias" | "importar" | "nuevo" | { mov }
  const fichero = useRef(null);
  const idsTodas = useMemo(() => (usaCuentas ? cuentas.map((c) => c.id) : []), [usaCuentas, cuentas]);
  const sel = useMemo(() => (selManual ? selManual.filter((id) => idsTodas.includes(id)) : idsTodas), [selManual, idsTodas]);
  const todasSel = sel.length === idsTodas.length;
  const selClave = sel.join(",");
  useEffect(() => {
    if (sel.length) cargarMovs(sel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selClave, cargarMovs]);
  const movsListos = sel.every((id) => id in movs);
  const libro = useMemo(
    () => (usaCuentas ? libroDeCuentas({ doc: fin, cuentas, movs, sel }) : fin ? libroMayor(fin) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fin, usaCuentas, cuentas, movs, selClave],
  );
  const anios = useMemo(() => [...new Set(libro.map((x) => Number(x.fecha.slice(0, 4))).concat(HOY.getFullYear()))].sort((a, b) => a - b), [libro, HOY]);
  const [anio, setAnio] = useState(HOY.getFullYear());
  const ciclos = useMemo(() => ciclosDeCobro(libro), [libro]);

  if (!fin && !usaCuentas) {
    return (
      <Tarjeta id="historico" className="t-historico">
        <Cabecera icono="historico" titulo="Histórico" />
        <p className="tarea-vacio">{cuentas === undefined ? "Cargando tus cuentas…" : "Aún no tienes cuentas. Crea una desde aquí, o importa tu plan de finanzas (abajo del todo, «Importar plan de finanzas»)."}</p>
        {cuentas !== undefined && cuentas !== null && <button className="boton boton-suave" onClick={() => setDlg("cuentas")}><Ico n="mas" />Crear cuentas</button>}
        <CuentasDialog abierto={dlg === "cuentas"} onClose={() => setDlg(null)} />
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

  const modoEf = modo ?? (ciclos.length ? "ciclos" : "meses");
  const ciclo = modoEf === "ciclos" && cicloSel !== null ? ciclos[cicloSel] : null;
  const delAnio = ciclos.map((c, i) => ({ ...c, i })).filter((c) => c.anio === anio);
  const r = ciclo ? resumenRango(libro, ciclo.desde, ciclo.hasta, conPrevisto) : resumenAnio(libro, anio, conPrevisto, modoEf === "meses" ? mes : null);
  const esPeriodo = r.dias.length > 0;
  // what to compare with: the same kind of period one step back
  let antes;
  if (ciclo) antes = cicloSel > 0 ? resumenRango(libro, ciclos[cicloSel - 1].desde, ciclos[cicloSel - 1].hasta, conPrevisto) : { n: 0 };
  else if (esPeriodo) antes = resumenAnio(libro, mes === 0 ? anio - 1 : anio, conPrevisto, mes === 0 ? 11 : mes - 1);
  else antes = resumenAnio(libro, anio - 1, conPrevisto);
  const hayAntes = antes.n > 0;
  const de = ciclo ? "ciclo" : esPeriodo ? "mes" : "año";
  const mesesConDatos = resumenAnio(libro, anio, conPrevisto).meses;
  const serie = esPeriodo ? r.dias : r.meses;
  const maxSerie = Math.max(1, ...serie.flatMap((m) => [m.ing, m.gas]));
  const maxTipo = Math.max(1, ...r.porTipo.map((t) => t.total));
  const maxConc = Math.max(1, ...r.conceptos.map((t) => t.total));
  const todos = anios.map((a) => ({ a, ...resumenAnio(libro, a, conPrevisto) })).filter((x) => x.n > 0);
  const nombrePeriodo = ciclo ? `ciclo de ${MESES[ciclo.mes]}` : esPeriodo ? `${MESES[mes]} ${anio}` : null;
  const titulo = ciclo ? `Histórico · ${nombrePeriodo}` : esPeriodo ? `Histórico · ${nombrePeriodo}` : `Histórico ${anio}`;
  const rangoTxt = esPeriodo ? `${fechaCorta(desdeIso(r.desde))} – ${fechaCorta(desdeIso(r.hasta))}` : null;
  const lista = verTodos ? r.lista : r.lista.slice(0, 40);
  // Real balance of the bank account(s) (the statement's own balance column), which includes own transfers
  let apertura = null;
  let cierre = null;
  let hastaSaldo = r.hasta;
  if (usaCuentas) {
    sel.forEach((id) => {
      const filas = movs[id] || [];
      const ultima = filas.length ? filas[filas.length - 1].fecha : null;
      if (!ultima || r.desde > ultima) return;
      const a0 = saldoDeFilas(filas, sumaDias(r.desde, -1));
      const hasta = r.hasta > ultima ? ultima : r.hasta;
      const c0 = saldoDeFilas(filas, hasta);
      if (a0 === null || c0 === null) return;
      apertura = (apertura ?? 0) + a0;
      cierre = (cierre ?? 0) + c0;
      if (hasta < hastaSaldo) hastaSaldo = hasta;
    });
  } else {
    const bk = fin.banco;
    if (bk && r.desde <= bk.hasta) {
      hastaSaldo = r.hasta > bk.hasta ? bk.hasta : r.hasta;
      apertura = saldoEn(bk, sumaDias(r.desde, -1));
      cierre = saldoEn(bk, hastaSaldo);
    }
  }

  return (
    <Tarjeta id="historico" className="t-historico">
      <Cabecera icono="historico" titulo={titulo}>
        <div className="t-acciones">
          <div className="segmento" role="tablist" aria-label="Qué contar">
            <button role="tab" aria-selected={!conPrevisto} onClick={() => setConPrevisto(false)}>Real</button>
            <button role="tab" aria-selected={conPrevisto} onClick={() => setConPrevisto(true)}>Con lo previsto</button>
          </div>
          {ciclos.length > 0 && (
            <div className="segmento" role="tablist" aria-label="Cómo dividir el año">
              <button role="tab" aria-selected={modoEf === "ciclos"} onClick={() => { setModo("ciclos"); setMes(null); setCicloSel(null); }} title="De cobro a cobro">Ciclos de cobro</button>
              <button role="tab" aria-selected={modoEf === "meses"} onClick={() => { setModo("meses"); setMes(null); setCicloSel(null); }}>Meses</button>
            </div>
          )}
          <div className="segmento" role="tablist" aria-label="Año">
            {anios.map((a) => <button key={a} role="tab" aria-selected={anio === a} onClick={() => { setAnio(a); setMes(null); setCicloSel(null); }}>{a}</button>)}
          </div>
        </div>
      </Cabecera>

      {cuentas !== undefined && (
        <>
          <div className="hist-cuentas" aria-label="Cuenta">
            {usaCuentas && (
              <>
                <button aria-pressed={todasSel} onClick={() => setSelManual(null)}>Todas las cuentas</button>
                {cuentas.map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={!todasSel && sel.includes(c.id)}
                    onClick={() => setSelManual(todasSel ? [c.id] : sel.includes(c.id) ? (sel.length > 1 ? sel.filter((x) => x !== c.id) : sel) : [...sel, c.id])}
                  >
                    <i className="cuenta-punto" style={{ background: colorCuenta(c.color) }} />
                    {c.nombre}
                    {(c.miembros || []).length > 1 ? " · compartida" : ""}
                  </button>
                ))}
              </>
            )}
            {cuentas !== null && <button onClick={() => setDlg("cuentas")}><Ico n="mas" />{usaCuentas ? "Cuentas" : "Crear cuentas"}</button>}
          </div>
          {usaCuentas && (
            <div className="hist-herramientas">
              <button className="boton boton-suave" onClick={() => setDlg("nuevo")}><Ico n="mas" />Movimiento</button>
              <button className="boton boton-suave" onClick={() => setDlg("categorias")} disabled={sel.length !== 1} title={sel.length === 1 ? "Categorías y colores de esta cuenta" : "Elige una sola cuenta para editar sus categorías"}>Categorías y colores</button>
              <button className="boton boton-suave" onClick={() => setDlg("importar")}>Importar extracto</button>
            </div>
          )}
          {cuentas === null && (
            <p className="nota-pie" style={{ marginTop: 0, marginBottom: 14 }}>Para tener varias cuentas, categorías y compartir con otra persona, ejecuta <b>life_accounts.sql</b> en Supabase. Mientras tanto ves tu cuenta personal.</p>
          )}
        </>
      )}

      <div className="hist-meses-sel" role="tablist" aria-label={modoEf === "ciclos" ? "Ciclo" : "Mes"}>
        <button role="tab" aria-selected={modoEf === "ciclos" ? cicloSel === null : mes === null} onClick={() => { setMes(null); setCicloSel(null); }}>Año</button>
        {modoEf === "ciclos"
          ? delAnio.map((c) => (
              <button key={c.desde} role="tab" aria-selected={cicloSel === c.i} onClick={() => setCicloSel(c.i)} title={`${fechaCorta(desdeIso(c.desde))} – ${fechaCorta(desdeIso(c.hasta))}`}>
                {cap(MESES_C[c.mes])}{c.parcial ? "*" : ""}
              </button>
            ))
          : MESES_C.map((m, i) => {
              const hay = mesesConDatos[i].ing + mesesConDatos[i].gas > 0;
              return <button key={m} role="tab" aria-selected={mes === i} disabled={!hay} onClick={() => setMes(i)}>{cap(m)}</button>;
            })}
      </div>
      {ciclo && (
        <p className="nota-pie" style={{ marginTop: -6, marginBottom: 14 }}>
          Del <b>{rangoTxt.split(" – ")[0]}</b> al <b>{rangoTxt.split(" – ")[1]}</b>: desde que cobras hasta el día antes del siguiente cobro.
          {ciclo.parcial ? " (*Tramo inicial, antes del primer cobro del extracto.)" : ""}{ciclo.enCurso ? " Ciclo en curso." : ""}
        </p>
      )}

      {r.n === 0 ? (
        <p className="tarea-vacio">
          {conPrevisto ? `No hay movimientos en ${nombrePeriodo ?? anio}.` : `Aún no hay movimientos reales en ${nombrePeriodo ?? anio}. Importa tu extracto, marca como pagadas tus líneas o apunta gastos e ingresos, o mira «Con lo previsto».`}
        </p>
      ) : (
        <>
          <div className="hist-kpis">
            <Kpi titulo="Ingresos" valor={eur(r.ingresos)} tono="pos" pie={hayAntes ? <Delta ahora={r.ingresos} antes={antes.ingresos} de={de} /> : <em>{r.maxIngreso ? `Mayor: ${r.maxIngreso.concepto.slice(0, 28)}` : ""}</em>} />
            <Kpi titulo="Gastos" valor={eur(r.gastos)} pie={hayAntes ? <Delta ahora={r.gastos} antes={antes.gastos} malSiSube de={de} /> : null} />
            <Kpi titulo="Balance" valor={`${r.balance > 0 ? "+" : ""}${eur(r.balance)}`} tono={r.balance >= 0 ? "pos" : "neg"} pie={r.ahorro !== null ? <em>{Math.round(r.ahorro * 100)} % de lo que ingresas</em> : null} />
            {cierre !== null && apertura !== null && (
              <Kpi
                titulo="Saldo real en cuenta"
                valor={eur(cierre)}
                pie={<em>{hastaSaldo !== r.hasta ? `al ${fechaCorta(desdeIso(hastaSaldo))} · ` : ""}empezó en {eur(apertura)} · {cierre - apertura >= 0 ? "+" : "−"}{eur(Math.abs(cierre - apertura))} (con traspasos)</em>}
              />
            )}
            <Kpi titulo="Gasto máximo" valor={r.maxGasto ? eur(r.maxGasto.importe, true) : "—"} pie={r.maxGasto ? <em>{r.maxGasto.concepto.slice(0, 28)} · {fechaCorta(desdeIso(r.maxGasto.fecha))}</em> : null} />
            {!esPeriodo ? (
              <>
                <Kpi titulo="Gasto medio al mes" valor={eur(r.mediaMes)} pie={<em>en los meses con gasto</em>} />
                <Kpi titulo="Mes de más gasto" valor={r.peorMes ? cap(MESES[r.peorMes.i]) : "—"} pie={r.peorMes ? <em>{eur(r.peorMes.gas)}</em> : null} />
              </>
            ) : (
              <>
                <Kpi titulo="Gasto medio al día" valor={eur(r.mediaDia, true)} pie={<em>sobre los {r.dias.length} días del {ciclo ? "ciclo" : "mes"}</em>} />
                <Kpi titulo="Día de más gasto" valor={r.peorDia ? fechaCorta(desdeIso(r.peorDia.fecha)) : "—"} pie={r.peorDia ? <em>{eur(r.peorDia.gas)}</em> : null} />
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

          <div className={`hist-meses ${esPeriodo ? "por-dias" : ""}`} aria-label="Ingresos y gastos">
            {serie.map((m, i) => (
              <div key={i} className="hist-mes">
                <div className="hist-barras">
                  <span className="ing" style={{ height: `${(m.ing / maxSerie) * 100}%` }} title={`Ingresos ${eur(m.ing)}`} />
                  <span className="gas" style={{ height: `${(m.gas / maxSerie) * 100}%` }} title={`Gastos ${eur(m.gas)}`} />
                </div>
                <small>{esPeriodo ? Number(m.fecha.slice(8)) : MESES_C[i]}</small>
              </div>
            ))}
          </div>
          <div className="leyenda"><span><i style={{ background: "var(--verde)" }} />Ingresos</span><span><i style={{ background: "var(--coral)" }} />Gastos</span></div>

          <div className="hist-pie">
            <div>
              <h3 className="hist-h">Gasto por {usaCuentas ? "categoría" : "tipo"}</h3>
              <ul className="categorias">
                {r.porTipo.map((t, i) => (
                  <li key={t.tipo} style={{ "--i": i }}>
                    <div><span className="hl-cat">{t.color && <i style={{ background: t.color }} />}{t.tipo}</span><b>{eur(t.total)} <small>{Math.round((t.total / r.gastos) * 100)} %</small></b></div>
                    <div className="barra fina"><span style={{ "--p": t.total / maxTipo, background: t.color || "var(--coral)" }} /></div>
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

          {esPeriodo && (
            <div className="hist-lista">
              <h3 className="hist-h">Todos los movimientos del {ciclo ? nombrePeriodo : MESES[mes]}</h3>
              <ul>
                {lista.map((x) => (
                  <li key={x.id} className={`${x.interno ? "interno" : ""} ${usaCuentas && x.cuentaId ? "clic" : ""}`} onClick={() => usaCuentas && x.cuentaId && setDlg({ mov: x })}>
                    <span className="hl-fecha">{fechaCorta(desdeIso(x.fecha))}</span>
                    <span className="hl-texto">{x.concepto.slice(0, 48)}<small className="hl-cat">{x.catColor && <i style={{ background: x.catColor }} />}{x.catNombre || x.tipo}{!todasSel && sel.length === 1 ? "" : x.cuentaNombre ? ` · ${x.cuentaNombre}` : ""}{x.real ? "" : " · previsto"}</small></span>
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

      {!usaCuentas && (
        <div className="hist-import">
          <input ref={fichero} type="file" accept=".csv,text/csv" hidden onChange={importa} />
          <button className="boton boton-suave" onClick={() => fichero.current?.click()}><Ico n="mas" />Importar extracto del banco (CSV de Revolut)</button>
          <p className="nota-pie" style={{ margin: 0 }}>
            {fin.banco ? <>Extracto cargado: <b>{fechaCorta(desdeIso(fin.banco.desde))} {desdeIso(fin.banco.desde).getFullYear()}</b> – <b>{fechaCorta(desdeIso(fin.banco.hasta))} {desdeIso(fin.banco.hasta).getFullYear()}</b> · {fin.banco.movs.length} movimientos. Después de esa fecha cuenta tu plan y lo que apuntes a mano. </> : "Aún no hay extracto cargado. "}
            Sube de nuevo el extracto cuando quieras actualizarlo: no duplica lo ya importado.
          </p>
        </div>
      )}
      {usaCuentas && !movsListos && <p className="nota-pie">Cargando movimientos…</p>}

      <CuentasDialog abierto={dlg === "cuentas"} onClose={() => setDlg(null)} />
      <CategoriasDialog abierto={dlg === "categorias"} onClose={() => setDlg(null)} cuenta={(cuentas || []).find((c) => c.id === sel[0])} />
      <ImportarDialog abierto={dlg === "importar"} onClose={() => setDlg(null)} />
      <MovDialog abierto={dlg === "nuevo" || Boolean(dlg && dlg.mov)} onClose={() => setDlg(null)} mov={dlg && dlg.mov ? dlg.mov : null} cuentaIdNueva={sel.length === 1 ? sel[0] : ""} />
    </Tarjeta>
  );
};

export default Historico;
