import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import Reloj from "./Reloj";
import { proximoCumple, sinTildes } from "./contactosUtil";
import LifeSpotify from "./LifeSpotify";
import foto from "../../assets/life/navidad-nueva-york.jpg";
import { Ico, DIAS, MESES, cap, cuando, desdeIso, diasEntre, duracion, hm, iso, semanaIso } from "./util.jsx";

const textoTiempo = (c) =>
  c === 0 ? "Despejado" : c <= 2 ? "Algo de nubes" : c === 3 ? "Nublado" : c <= 48 ? "Niebla" : c <= 57 ? "Llovizna" : c <= 67 ? "Lluvia" : c <= 77 ? "Nieve" : c <= 82 ? "Chubascos" : "Tormenta";
const iconoTiempo = (c) =>
  c === 0 ? "sol" : c <= 2 ? "solnube" : c === 3 ? "nube" : c <= 48 ? "niebla" : c <= 67 ? "lluvia" : c <= 77 ? "nieve" : c <= 82 ? "lluvia" : "tormenta";

const EXAMPLE = {
  actual: { temp: 14, codigo: 3 }, max: 16, min: 8, ejemplo: true, lluviaDesde: null,
  horas: [{ h: 12, temp: 15, codigo: 2, lluvia: 5 }, { h: 15, temp: 16, codigo: 3, lluvia: 20 }, { h: 18, temp: 13, codigo: 61, lluvia: 70 }, { h: 21, temp: 10, codigo: 61, lluvia: 60 }],
};

// Free gaps of 45+ min between 08:00 and 22:00
const libresHoy = (HOY, deHoy) => {
  const ini = new Date(HOY); ini.setHours(8, 0, 0, 0);
  const fin = new Date(HOY); fin.setHours(22, 0, 0, 0);
  const huecos = [];
  let t = ini;
  deHoy.forEach((e) => {
    if (e.ini > t) huecos.push({ a: new Date(t), b: new Date(Math.min(e.ini, fin)) });
    if (e.fin > t) t = e.fin;
  });
  if (t < fin) huecos.push({ a: new Date(t), b: fin });
  return huecos.map((h) => ({ ...h, min: (h.b - h.a) / 6e4 })).filter((h) => h.min >= 45);
};

const LineaDelDia = ({ libre, deHoy }) => {
  const { AHORA } = useLife();
  const H0 = 7, H1 = 23;
  const x = (d) => ((d.getHours() + d.getMinutes() / 60 - H0) / (H1 - H0)) * 100;
  const marcas = [];
  for (let h = H0; h <= H1; h += 2) marcas.push(h);
  const pAhora = x(AHORA);
  return (
    <div className="linea-dia" aria-label="Tu día de 7:00 a 23:00">
      <div className="ld-pista">
        {libre.filter((h) => h.b > AHORA && h.min >= 60).map((h, i) => (
          <div key={i} className="ld-libre" style={{ left: `${x(h.a)}%`, width: `${x(h.b) - x(h.a)}%` }}>
            <span>Libre · {duracion(h.min)}</span>
          </div>
        ))}
        {deHoy.map((e, i) => {
          const pasado = e.fin <= AHORA;
          const ahora = e.ini <= AHORA && e.fin > AHORA;
          return (
            <div key={i} className={`ld-ev ${pasado ? "pasado" : ""} ${ahora ? "ahora" : ""}`} style={{ left: `${x(e.ini)}%`, width: `${x(e.fin) - x(e.ini)}%`, "--c": e.color, "--i": i }}>
              <b>{e.titulo}</b>
              <small>{hm(e.ini)} · {duracion((e.fin - e.ini) / 6e4)}</small>
            </div>
          );
        })}
        {pAhora >= 0 && pAhora <= 100 && (
          <div className="ld-ahora" style={{ left: `${pAhora}%` }}><span>{hm(AHORA)}</span></div>
        )}
      </div>
      <div className="ld-marcas">
        {marcas.map((h) => (
          <span key={h} className="ld-marca" style={{ left: `${((h - H0) / (H1 - H0)) * 100}%` }}>{h}:00</span>
        ))}
      </div>
    </div>
  );
};

const Hero = () => {
  const { D, HOY, AHORA, eventos, tiempo, venceItems, colorCal, tareas, contactos, CAL, calEstado } = useLife();
  const cargandoAgenda = calEstado === "cargando" && CAL.fuente === "ninguno";
  const sinAgenda = calEstado === "ninguno";
  const h = AHORA.getHours();
  const franja = h < 6 ? "noche" : h < 13 ? "manana" : h < 20 ? "tarde" : "noche";
  const saludo = h < 6 ? "Buenas noches" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";

  const deHoy = eventos.filter((e) => iso(e.ini) === iso(HOY) && !e.todoElDia).map((e) => ({ ...e, color: colorCal(e.calendario) }));
  const ahoraEv = deHoy.find((e) => e.ini <= AHORA && e.fin > AHORA);
  const siguiente = deHoy.find((e) => e.ini > AHORA);
  const libre = libresHoy(HOY, deHoy);
  const libreMin = libre.reduce((s, l) => s + l.min, 0);
  const vencePronto = [...venceItems].sort((a, b) => a.fecha.localeCompare(b.fecha)).find((v) => !v.hecho);
  const cumple = eventos.find((e) => e.calendario === "cumples" && e.ini >= HOY && diasEntre(HOY, e.ini) <= 7);
  const t = tiempo || EXAMPLE;

  const lineas = [];
  if (cargandoAgenda) lineas.push(<><Ico n="calendario" /><span>Cargando tu agenda…</span></>);
  else if (sinAgenda) lineas.push(<><Ico n="calendario" /><span>Conecta tus calendarios para ver aquí tu día.</span></>);
  else lineas.push(<><Ico n="calendario" /><span>Hoy tienes <b>{deHoy.length} {deHoy.length === 1 ? "cosa" : "cosas"}</b> en la agenda y <b>{duracion(libreMin)} libres</b> entre las 8 y las 22.</span></>);
  if (ahoraEv) {
    lineas.push(<><Ico n="reloj" /><span>Ahora: <b>{ahoraEv.titulo}</b>{siguiente ? <>. Después, <b>{siguiente.titulo}</b> a las {hm(siguiente.ini)}</> : null}.</span></>);
  } else if (siguiente) {
    const m = Math.round((siguiente.ini - AHORA) / 6e4);
    lineas.push(<><Ico n="reloj" /><span>Lo siguiente: <b>{siguiente.titulo}</b> {m < 90 ? <>en <b>{m} min</b></> : <>a las <b>{hm(siguiente.ini)}</b></>}.</span></>);
  }
  if (tiempo && tiempo.lluviaDesde != null) {
    lineas.push(<><Ico n="paraguas" /><span><b>Lluvia desde las {tiempo.lluviaDesde}:00</b>: coge paraguas.</span></>);
  }
  if (vencePronto) {
    const n = diasEntre(HOY, desdeIso(vencePronto.fecha));
    lineas.push(<><Ico n="aviso" /><span><b>{n === 0 ? "Hoy" : n < 0 ? "Hace " + -n + " días" : n + " días"}</b>{n < 0 ? " sin apuntar" : " para"}: {vencePronto.que.toLowerCase()}.</span></>);
  }
  const pendientes = tareas.doc.tareas.filter((t) => !t.hecha);
  if (pendientes.length) {
    const hoy = pendientes.filter((t) => t.fecha && t.fecha <= iso(HOY)).length;
    lineas.push(<><Ico n="tareas" /><span>Tienes <b>{pendientes.length} {pendientes.length === 1 ? "tarea pendiente" : "tareas pendientes"}</b>{hoy ? <>, <b>{hoy} para hoy</b></> : null}.</span></>);
  }
  if (cumple) {
    lineas.push(<><Ico n="regalo" /><span>{cumple.titulo} <b>{cuando(diasEntre(HOY, cumple.ini), HOY)}</b>.</span></>);
  }
  // birthdays of the people in the contact book (skip one the calendar already announced)
  const cumpleContacto = contactos.doc.contactos
    .map((c) => ({ c, p: proximoCumple(c, HOY) }))
    .filter((x) => x.p && x.p.dias <= 7 && !(cumple && sinTildes(cumple.titulo).includes(sinTildes(x.c.nombre.split(" ")[0]))))
    .sort((a, b) => a.p.dias - b.p.dias)[0];
  if (cumpleContacto) {
    lineas.push(<><Ico n="regalo" /><span>Cumple de {cumpleContacto.c.nombre}{cumpleContacto.p.edad ? ` (${cumpleContacto.p.edad})` : ""} <b>{cuando(cumpleContacto.p.dias, HOY)}</b>.</span></>);
  }

  return (
    <Tarjeta id="hoy" className="hero" data-franja={franja} aria-label="Hoy">
      <div className="hero-foto" aria-hidden="true" style={{ backgroundImage: `url(${foto})` }} />
      <div className="hero-velo" aria-hidden="true" />
      <div className="hero-cuerpo">
        <div className="hero-texto">
          <p className="hero-fecha">{cap(DIAS[HOY.getDay()])}, {HOY.getDate()} de {MESES[HOY.getMonth()]} · semana {semanaIso(HOY)}</p>
          <h1>{saludo}, <em>{D.persona.nombre}</em></h1>
          <ul className="resumen">
            {lineas.map((l, i) => <li key={i} style={{ "--i": i }}>{l}</li>)}
          </ul>
        </div>
        <div className="hero-centro">
          <Reloj />
          <LifeSpotify />
        </div>
        <div className="tiempo" title={t.ejemplo ? "Tiempo de ejemplo" : "Tiempo de Open-Meteo"}>
          <div className="tiempo-ahora">
            <Ico n={iconoTiempo(t.actual.codigo)} className="tiempo-ico" />
            <div><strong>{t.actual.temp}°</strong><span>{textoTiempo(t.actual.codigo)}</span></div>
          </div>
          <p className="tiempo-mm">{D.persona.ciudad} · máx {t.max}° · mín {t.min}°</p>
          <div className="tiempo-horas">
            {t.horas.map((x) => (
              <div key={x.h} className={x.lluvia >= 50 ? "llueve" : ""}>
                <small>{x.h}:00</small><Ico n={iconoTiempo(x.codigo)} /><b>{x.temp}°</b><em>{x.lluvia} %</em>
              </div>
            ))}
          </div>
        </div>
      </div>
      <LineaDelDia libre={cargandoAgenda || sinAgenda ? [] : libre} deHoy={deHoy} />
      <a className="hero-credito" href="https://unsplash.com/es/fotos/ev0lnT_qseg" target="_blank" rel="noreferrer">Foto: Kaydn Ito · Unsplash</a>
      <div className="hero-foco"><Ico n="objetivos" /><span>Foco de la semana: <b>{D.persona.foco}</b></span></div>
    </Tarjeta>
  );
};

export default Hero;
