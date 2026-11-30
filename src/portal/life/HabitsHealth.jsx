import { useLife } from "./LifeContext";
import { Tarjeta, Cuenta } from "./Tarjeta";
import { Anillo, Barras, Calor, area } from "./charts";
import { Cabecera, Chip, Ico, DIAS, DIAS_C, colorVar, cuando, diasEntre, hm, iso, masDias, num } from "./util.jsx";

// A habit is done if the user toggled it, otherwise as the sample data says.
export const useHabitos = () => {
  const { D, HOY, estado } = useLife();
  const hecho = (h, f) => {
    const c = estado.habitos[h.id];
    if (c && f in c) return !!c[f];
    return !!h.dias[f];
  };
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
  return { H: D.habitos, hecho, racha };
};

export const Habitos = () => {
  const { HOY, estado, set, avisar } = useLife();
  const { H, hecho, racha } = useHabitos();
  const lunes = masDias(HOY, -((HOY.getDay() + 6) % 7));
  const hechosHoy = H.filter((h) => hecho(h, iso(HOY))).length;

  // Heat map: 26 weeks, Monday to Sunday, laid out in 7 rows
  const inicio = masDias(lunes, -25 * 7);
  const vals = [];
  for (let c = 0; c < 26; c++) {
    for (let r = 0; r < 7; r++) {
      const d = masDias(inicio, c * 7 + r);
      vals.push(d > HOY ? null : H.filter((h) => hecho(h, iso(d))).length / H.length);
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
    const nuevo = { ...estado.habitos, [h.id]: { ...(estado.habitos[h.id] || {}), [f]: hecho(h, f) ? 0 : 1 } };
    set.habitos(nuevo);
    if (nuevo[h.id][f]) avisar(`${h.nombre}: apuntado`);
  };

  return (
    <Tarjeta id="habitos" className="t-habitos">
      <Cabecera icono="habitos" titulo="Hábitos"><Chip>Ejemplo</Chip><Chip cls={hechosHoy === H.length ? "chip-bien" : ""}>{hechosHoy} de {H.length} hoy</Chip></Cabecera>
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
            <span className="hab-nombre"><i><Ico n={h.icono} /></i>{h.nombre}</span>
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
    </Tarjeta>
  );
};

export const Salud = () => {
  const { D, HOY, AHORA, eventos } = useLife();
  const S = D.salud;
  const medio = S.sueno.reduce((s, x) => s + x.horas, 0) / S.sueno.length;
  const h = Math.floor(medio);
  const m = Math.round((medio - h) * 60);
  const pesoHoy = S.peso[S.peso.length - 1].kg;
  const peso30 = S.peso[0].kg;
  const pa = area(S.peso.map((p, i) => ({ x: i / (S.peso.length - 1), y: p.kg })), { ancho: 300, alto: 70, color: "var(--violeta)", id: "peso" });
  const cita = eventos.find((e) => e.calendario === "salud" && e.ini >= AHORA && !/gimnasio/i.test(e.titulo));
  const coma = (n) => String(n).replace(".", ",");
  return (
    <Tarjeta id="salud" className="t-salud">
      <Cabecera icono="salud" titulo="Salud"><Chip>Ejemplo</Chip><Chip>Sueño: meta {coma(S.suenoMeta)} h</Chip></Cabecera>
      <div className="salud-tres">
        <div className="mini">
          <small><Ico n="luna" />Sueño medio</small>
          <strong>{h}<span>h</span> {String(m).padStart(2, "0")}</strong>
          <em>{medio >= S.suenoMeta ? "Bien" : `Te faltan ${Math.round((S.suenoMeta - medio) * 60)} min`}</em>
        </div>
        <div className="mini mini-anillo">
          <small><Ico n="pasos" />Pasos hoy</small>
          <div className="mini-fila">
            <Anillo valor={S.pasosHoy / S.pasosMeta} tam={40} grosor={5} color="var(--verde)" />
            <div><strong><Cuenta valor={S.pasosHoy} /></strong></div>
          </div>
          <em>de {num(S.pasosMeta)}</em>
        </div>
        <div className="mini">
          <small><Ico n="salud" />Peso</small>
          <strong>{coma(pesoHoy)}<span>kg</span></strong>
          <em className="bien">{coma((pesoHoy - peso30).toFixed(1))} kg en 30 días</em>
        </div>
      </div>
      <div className="salud-graf">
        <div><small>Últimas 14 noches</small><Barras datos={S.sueno.map((x) => ({ valor: x.horas, clase: x.horas >= S.suenoMeta ? "bien" : "", titulo: x.horas + " h" }))} alto={150} meta={S.suenoMeta} max={9} /></div>
        <div><small>Peso, 30 días</small><div className="peso-graf">{pa.svg()}</div></div>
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
