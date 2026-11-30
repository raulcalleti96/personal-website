import { useRef } from "react";
import { useLife } from "./LifeContext";
import { Tarjeta, Cuenta } from "./Tarjeta";
import { area, Anillo } from "./charts";
import { suscripcionesReales } from "./finance";
import { Cabecera, Chip, Ico, MESES, MESES_C, colorVar, cuando, desdeIso, diasEntre, eur, fechaCorta, iso } from "./util.jsx";

// ── Dinero ─────────────────────────────────────────────
export const Dinero = ({ detalle = false }) => {
  const { D, HOY, estado, set, avisar } = useLife();
  const dlg = useRef(null);
  const Dn = D.dinero;
  const gastos = [...Dn.gastos, ...estado.gastos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const total = gastos.reduce((s, g) => s + g.importe, 0);
  const diasMes = new Date(HOY.getFullYear(), HOY.getMonth() + 1, 0).getDate();
  const d = HOY.getDate();
  const quedan = Dn.presupuesto - total;
  const diasQuedan = diasMes - d + 1;
  const prevision = total + ((total - gastos.filter((g) => g.importe >= 300).reduce((s, g) => s + g.importe, 0)) / d) * (diasMes - d);
  const dif = total - Dn.mesPasadoHastaHoy;

  const acum = [];
  let s = 0;
  for (let i = 1; i <= d; i++) {
    s += gastos.filter((g) => desdeIso(g.fecha).getDate() === i).reduce((a, g) => a + g.importe, 0);
    acum.push({ x: (i - 1) / (diasMes - 1), y: s });
  }
  const max = Math.max(Dn.presupuesto, prevision) * 1.05;
  const a = area(acum, { ancho: 600, alto: 170, min: 0, max, color: "var(--coral)", id: "dinero" });
  const yPres = a.py(Dn.presupuesto);
  const xHoy = a.px(acum[acum.length - 1].x);
  const yHoy = a.py(total);
  const yPrev = a.py(prevision);

  const cats = Dn.categorias.map((c) => ({ ...c, gastado: gastos.filter((g) => g.categoria === c.id).reduce((s2, g) => s2 + g.importe, 0) }));
  const ultimos = gastos.slice(detalle ? -40 : -4).reverse();

  const guardarGasto = (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const importe = parseFloat(String(f.get("importe")).replace(/\./g, "").replace(",", "."));
    if (!(importe > 0)) {
      avisar("Pon un importe, por ejemplo 24,90");
      return;
    }
    set.gastos([...estado.gastos, { id: "n" + Date.now(), fecha: iso(HOY), concepto: String(f.get("concepto")).trim() || "Gasto", importe, categoria: f.get("categoria") }]);
    dlg.current.close();
    avisar(`Apuntado: ${eur(importe, true)}`);
  };

  return (
    <Tarjeta id="dinero" className="t-dinero">
      <Cabecera icono="dinero" titulo={`Dinero · ${MESES[HOY.getMonth()]}`}>
        <Chip>Ejemplo</Chip>
        <button className="boton boton-fuerte" onClick={() => { dlg.current.querySelector("form").reset(); dlg.current.showModal(); }}>
          <Ico n="mas" />Gasto
        </button>
      </Cabecera>
      <div className="dinero-cima">
        <div className="dinero-grande">
          <p><strong><Cuenta valor={total} fmt="eur" /></strong><span>de {eur(Dn.presupuesto)}</span></p>
          <p className="dinero-sub">
            {quedan >= 0
              ? <>Te quedan <b>{eur(quedan)}</b> para {diasQuedan} días: <b>{eur(quedan / diasQuedan)} al día</b>.</>
              : <>Te has pasado <b>{eur(-quedan)}</b> del presupuesto.</>}
          </p>
          <div className="dinero-chips">
            <Chip cls={dif <= 0 ? "chip-bien" : "chip-mal"}><Ico n={dif <= 0 ? "bajada" : "subida"} />{eur(Math.abs(dif))} {dif <= 0 ? "menos" : "más"} que el mes pasado a estas alturas</Chip>
            <Chip cls={prevision <= Dn.presupuesto ? "" : "chip-mal"}>Previsión: {eur(prevision)}</Chip>
          </div>
        </div>
        <div className="dinero-graf">
          {a.svg(
            <>
              <line x1="0" x2="600" y1={yPres} y2={yPres} className="linea-presupuesto" />
              <line x1={xHoy} y1={yHoy} x2="600" y2={yPrev} className="linea-prevision" />
              <circle cx={xHoy} cy={yHoy} r="5" className="punto-hoy" />
            </>,
          )}
          <div className="dinero-ejes"><span>1 {MESES_C[HOY.getMonth()]}</span><span>Presupuesto {eur(Dn.presupuesto)}</span><span>{diasMes} {MESES_C[HOY.getMonth()]}</span></div>
        </div>
      </div>
      <div className="dinero-pie">
        <ul className="categorias">
          {cats.map((c, i) => {
            const p = c.gastado / c.presupuesto;
            return (
              <li key={c.id} style={{ "--i": i }}>
                <div>
                  <span><i style={{ background: colorVar(c.color) }} />{c.nombre}</span>
                  <b className={p > 1 ? "mal" : ""}>{eur(c.gastado)} <small>/ {eur(c.presupuesto)}</small></b>
                </div>
                <div className="barra fina"><span style={{ "--p": Math.min(1, p), background: p > 1 ? "var(--rojo)" : colorVar(c.color) }} /></div>
              </li>
            );
          })}
        </ul>
        <div className="movimientos">
          <h3>{detalle ? "Todos los movimientos" : "Últimos movimientos"}</h3>
          <ul>
            {ultimos.map((g) => (
              <li key={g.id}>
                <span>
                  <i style={{ background: colorVar((Dn.categorias.find((c) => c.id === g.categoria) || {}).color) }} />
                  {g.concepto}<small>{cuando(diasEntre(HOY, desdeIso(g.fecha)), HOY)}</small>
                </span>
                <b>−{eur(g.importe, true)}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <dialog className="modal" ref={dlg}>
        <form method="dialog" onSubmit={guardarGasto}>
          <h3>Nuevo gasto</h3>
          <label>Concepto<input name="concepto" required placeholder="Supermercado" autoComplete="off" /></label>
          <label>Importe (€)<input name="importe" required inputMode="decimal" placeholder="24,90" autoComplete="off" /></label>
          <label>Categoría
            <select name="categoria">{Dn.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
          </label>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={() => dlg.current.close()}>Cancelar</button>
            <button type="submit" className="boton boton-fuerte">Guardar</button>
          </div>
        </form>
      </dialog>
    </Tarjeta>
  );
};

// ── Suscripciones ──────────────────────────────────────
export const Suscripciones = () => {
  const { D, HOY, fin } = useLife();
  const S = [...(fin ? suscripcionesReales(fin, HOY) : D.suscripciones)].sort((a, b) => a.cobro.localeCompare(b.cobro));
  const mensual = (x) => (x.cada === "año" ? x.precio / 12 : x.precio);
  const alMes = S.reduce((s, x) => s + mensual(x), 0);
  const mayor = [...S].sort((a, b) => mensual(b) - mensual(a))[0];
  return (
    <Tarjeta id="suscripciones" className="t-suscripciones">
      <Cabecera icono="suscripciones" titulo="Suscripciones">{!fin && <Chip>Ejemplo</Chip>}<Chip>{S.length} activas</Chip></Cabecera>
      <div className="sus-total">
        <strong><Cuenta valor={alMes} fmt="eur2" /></strong><span>al mes</span><em>{eur(alMes * 12)} al año</em>
      </div>
      <ul className="sus-lista">
        {S.map((x, i) => {
          const n = diasEntre(HOY, desdeIso(x.cobro));
          return (
            <li key={x.nombre} style={{ "--i": i }}>
              <span className="sus-logo" style={{ "--c": x.color }}>{x.letra}</span>
              <div>
                <b>{x.nombre}</b>
                <small>Cobra {n <= 1 ? <em>{cuando(n, HOY)}</em> : cuando(n, HOY)} · {fechaCorta(desdeIso(x.cobro))}</small>
              </div>
              <strong>{eur(x.precio, true)}<small>/{x.cada}</small></strong>
            </li>
          );
        })}
      </ul>
      <p className="nota-pie">Lo que más pesa: <b>{mayor.nombre}</b>, el {Math.round((mensual(mayor) / alMes) * 100)} % del total.</p>
    </Tarjeta>
  );
};

// ── Huchas ─────────────────────────────────────────────
export const Huchas = () => {
  const { D } = useLife();
  const total = D.ahorro.reduce((s, a) => s + a.tengo, 0);
  return (
    <Tarjeta id="ahorro" className="t-ahorro">
      <Cabecera icono="ahorro" titulo="Huchas"><Chip>Ejemplo</Chip><Chip>{eur(total)} ahorrados</Chip></Cabecera>
      <ul className="huchas">
        {D.ahorro.map((a, i) => {
          const p = a.tengo / a.meta;
          return (
            <li key={a.nombre} style={{ "--i": i, "--c": colorVar(a.color) }}>
              <Anillo valor={p} tam={58} grosor={6} color={colorVar(a.color)} centro={<text x="29" y="33" textAnchor="middle" className="anillo-texto">{Math.round(p * 100)}%</text>} />
              <div><b>{a.nombre}</b><span>{eur(a.tengo)} de {eur(a.meta)}</span><small>{a.nota}</small></div>
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
};
