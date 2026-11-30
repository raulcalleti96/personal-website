import { useMemo, useState } from "react";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { libroMayor, resumenAnio } from "./finance";
import { Cabecera, Chip, MESES, MESES_C, cap, desdeIso, eur, fechaCorta } from "./util.jsx";

const Delta = ({ ahora, antes, malSiSube = false }) => {
  if (antes === null || antes === undefined || antes === 0) return null;
  const d = ahora - antes;
  const subio = d > 0;
  const bien = malSiSube ? !subio : subio;
  return <em className={bien ? "bien" : "mal"}>{subio ? "▲" : "▼"} {eur(Math.abs(d))} frente al año anterior</em>;
};

const Kpi = ({ titulo, valor, pie, tono }) => (
  <div className="mini hist-kpi">
    <small>{titulo}</small>
    <strong className={tono || ""}>{valor}</strong>
    {pie}
  </div>
);

// Yearly history of money in and out (income, expenses, biggest expense…)
const Historico = () => {
  const { fin, HOY } = useLife();
  const [conPrevisto, setConPrevisto] = useState(false);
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

  const r = resumenAnio(libro, anio, conPrevisto);
  const antes = resumenAnio(libro, anio - 1, conPrevisto);
  const hayAntes = antes.n > 0;
  const maxMes = Math.max(1, ...r.meses.flatMap((m) => [m.ing, m.gas]));
  const maxTipo = Math.max(1, ...r.porTipo.map((t) => t.total));
  const todos = anios.map((a) => ({ a, ...resumenAnio(libro, a, conPrevisto) })).filter((x) => x.n > 0);

  return (
    <Tarjeta id="historico" className="t-historico">
      <Cabecera icono="historico" titulo={`Histórico ${anio}`}>
        <div className="t-acciones">
          <div className="segmento" role="tablist" aria-label="Qué contar">
            <button role="tab" aria-selected={!conPrevisto} onClick={() => setConPrevisto(false)}>Real</button>
            <button role="tab" aria-selected={conPrevisto} onClick={() => setConPrevisto(true)}>Con lo previsto</button>
          </div>
          <div className="segmento" role="tablist" aria-label="Año">
            {anios.map((a) => <button key={a} role="tab" aria-selected={anio === a} onClick={() => setAnio(a)}>{a}</button>)}
          </div>
        </div>
      </Cabecera>

      {r.n === 0 ? (
        <p className="tarea-vacio">
          {conPrevisto ? `No hay movimientos en ${anio}.` : `Aún no hay movimientos reales en ${anio}. Marca como pagadas tus líneas o apunta gastos e ingresos, o mira «Con lo previsto».`}
        </p>
      ) : (
        <>
          <div className="hist-kpis">
            <Kpi titulo="Ingresos" valor={eur(r.ingresos)} tono="pos" pie={hayAntes ? <Delta ahora={r.ingresos} antes={antes.ingresos} /> : <em>{r.maxIngreso ? `Mayor: ${r.maxIngreso.concepto}` : ""}</em>} />
            <Kpi titulo="Gastos" valor={eur(r.gastos)} pie={hayAntes ? <Delta ahora={r.gastos} antes={antes.gastos} malSiSube /> : null} />
            <Kpi titulo="Balance" valor={`${r.balance > 0 ? "+" : ""}${eur(r.balance)}`} tono={r.balance >= 0 ? "pos" : "neg"} pie={r.ahorro !== null ? <em>{Math.round(r.ahorro * 100)} % de lo que ingresas</em> : null} />
            <Kpi titulo="Gasto máximo" valor={r.maxGasto ? eur(r.maxGasto.importe, true) : "—"} pie={r.maxGasto ? <em>{r.maxGasto.concepto} · {fechaCorta(desdeIso(r.maxGasto.fecha))}</em> : null} />
            <Kpi titulo="Gasto medio al mes" valor={eur(r.mediaMes)} pie={<em>en los meses con gasto</em>} />
            <Kpi titulo="Mes de más gasto" valor={r.peorMes ? cap(MESES[r.peorMes.i]) : "—"} pie={r.peorMes ? <em>{eur(r.peorMes.gas)}</em> : null} />
            <Kpi titulo="Movimientos" valor={String(r.n)} pie={<em>{conPrevisto ? "reales y previstos" : "reales"}</em>} />
            {r.maxIngreso && <Kpi titulo="Ingreso máximo" valor={eur(r.maxIngreso.importe, true)} tono="pos" pie={<em>{r.maxIngreso.concepto}</em>} />}
          </div>

          <div className="hist-meses" aria-label="Ingresos y gastos por mes">
            {r.meses.map((m, i) => (
              <div key={i} className="hist-mes">
                <div className="hist-barras">
                  <span className="ing" style={{ height: `${(m.ing / maxMes) * 100}%` }} title={`Ingresos ${eur(m.ing)}`} />
                  <span className="gas" style={{ height: `${(m.gas / maxMes) * 100}%` }} title={`Gastos ${eur(m.gas)}`} />
                </div>
                <small>{MESES_C[i]}</small>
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
            <div className="movimientos">
              <h3 className="hist-h">Los 5 gastos más grandes</h3>
              <ul>
                {r.top.map((g) => (
                  <li key={g.id}><span>{g.concepto}<small>{fechaCorta(desdeIso(g.fecha))}{g.real ? "" : " · previsto"}</small></span><b>−{eur(g.importe, true)}</b></li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      {todos.length > 0 && (
        <div className="colchon-tabla" style={{ marginTop: 22 }}>
          <h3 className="hist-h">Todos los años</h3>
          <div className="colchon-fila colchon-cab"><span>Año</span><span>Ingresos</span><span>Gastos</span><span>Balance</span><span>Gasto máx.</span></div>
          {todos.map((x) => (
            <div key={x.a} className="colchon-fila" onClick={() => setAnio(x.a)} style={{ cursor: "pointer" }}>
              <span>{x.a}</span>
              <span>{eur(x.ingresos)}</span>
              <span>{eur(x.gastos)}</span>
              <strong className={x.balance < 0 ? "mal" : ""}>{x.balance > 0 ? "+" : ""}{eur(x.balance)}</strong>
              <span>{x.maxGasto ? eur(x.maxGasto.importe) : "—"}</span>
            </div>
          ))}
        </div>
      )}
      <p className="nota-pie">
        <Chip>Qué cuenta</Chip> Cada línea de tus ciclos con su importe real si ya está pagada (o el previsto si activas «Con lo previsto»), más los gastos e ingresos que apuntes a mano. Cada movimiento va al año de su fecha.
      </p>
    </Tarjeta>
  );
};

export default Historico;
