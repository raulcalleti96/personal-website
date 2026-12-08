import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { LifeProvider, useLife } from "./LifeContext";
import { valido } from "./finance";
import CalendarConnect from "./CalendarConnect";
import Nieve from "./Nieve";
import Guirnalda from "./Guirnalda";
import { DetalleCtx, Ico, diasEntre, desdeIso, hm, cuando } from "./util.jsx";
import logoEmpire from "../../assets/life/empire-logo.svg";
import "./life.css";

const BASE = [
  ["hoy", "Hoy", "hoy"],
  ["calendario", "Calendario", "calendario"],
  ["vence", "Lo que vence", "vence"],
  ["dinero", "Dinero", "dinero"],
  ["habitos", "Hábitos", "habitos"],
  ["tareas", "Tareas", "tareas"],
  ["contactos", "Contactos", "contactos"],
  ["objetivos", "Objetivos", "objetivos"],
];
const seccionesDe = (fin, conCuentas) => {
  if (!fin) return conCuentas ? [...BASE.slice(0, 4), ["historico", "Histórico", "historico"], ...BASE.slice(4)] : BASE; // accounts shared with me, but no plan of my own
  const i = BASE.findIndex(([id]) => id === "dinero") + 1;
  return [...BASE.slice(0, i), ["historico", "Histórico", "historico"], ["plan", "Plan", "plan"], ["devoluciones", "Devoluciones", "devoluciones"], ...BASE.slice(i), ["colchon", "Colchón", "colchon"]];
};

const Lateral = ({ detalle, seccion }) => {
  const { D, HOY, AHORA, estado, set, fin, CAL, calEstado, calError, setCalDlg, navidad, cuentasApi } = useLife();
  const SECCIONES = seccionesDe(fin, (cuentasApi.cuentas || []).length > 0);
  const navigate = useNavigate();
  const [activo, setActivo] = useState("hoy");
  const user = useOutletContext()?.session?.user;
  const nombre = D.persona.nombre || user?.email || "";
  const avatarUrl = user?.user_metadata?.avatar_url;

  // Highlight the section being viewed (dashboard only)
  useEffect(() => {
    if (detalle) return undefined;
    const obs = new IntersectionObserver(
      (ents) => ents.forEach((en) => en.isIntersecting && setActivo(en.target.id)),
      { rootMargin: "-35% 0px -60% 0px" },
    );
    SECCIONES.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [detalle, fin]); // eslint-disable-line react-hooks/exhaustive-deps

  const inicioAno = new Date(HOY.getFullYear(), 0, 1);
  const finAno = new Date(HOY.getFullYear() + 1, 0, 1);
  const pct = (AHORA - inicioAno) / (finAno - inicioAno);
  const act = CAL.actualizado ? desdeIso(CAL.actualizado) : null;
  const claro = estado.tema === "light";

  const salir = async () => {
    await supabase.auth.signOut();
    navigate("/clients", { replace: true });
  };

  return (
    <aside className="lateral" aria-label="Menú">
      <Link to="/clients/life" className="marca" style={{ textDecoration: "none", color: "inherit" }}>
        <img className="marca-icono" src={logoEmpire} alt="Empire" />
        <span className="marca-texto">Empire<em>_Life</em></span>
      </Link>
      <nav className="menu">
        {SECCIONES.map(([id, txt, ic]) => {
          const cls = (detalle ? seccion === id : activo === id) ? "activo" : "";
          if (detalle) {
            return (
              <Link key={id} to={id === "hoy" ? "/clients/life" : `/clients/life/${id}`} className={cls}>
                <Ico n={ic} /><span>{txt}</span>
              </Link>
            );
          }
          return (
            <a key={id} href={`#${id}`} className={cls} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              <Ico n={ic} /><span>{txt}</span>
            </a>
          );
        })}
      </nav>
      <div className="lateral-pie">
        <button className="sync" onClick={() => setCalDlg(true)} title={calError || "Ajustes de calendarios"}>
          <span className={`sync-punto ${calEstado === "ok" ? "ok" : calEstado === "error" ? "mal" : ""}`} />
          <div>
            <strong>
              {calEstado === "ok" ? "Calendarios" : calEstado === "cargando" ? "Cargando agenda…" : calEstado === "error" ? "No se pudo conectar" : "Sin calendarios"}
            </strong>
            <small>
              {calEstado === "ok" && act
                ? `Actualizado ${cuando(diasEntre(HOY, act), HOY)} a las ${hm(act)}`
                : calEstado === "error" ? "Toca para revisarlo" : calEstado === "cargando" ? "Un momento" : "Toca para conectar"}
            </small>
          </div>
        </button>
        <div className="ano">
          <div className="ano-texto"><span>{HOY.getFullYear()}</span><strong>{Math.round(pct * 100)} %</strong></div>
          <div className="barra"><span style={{ "--p": pct }} /></div>
          <small>Quedan {diasEntre(HOY, finAno)} días</small>
        </div>
        <div className="lateral-enlaces">
          {navidad && (
            <button onClick={() => set.fiesta(!estado.fiesta)} title="Nieve y guirnaldas hasta el 7 de enero">
              <Ico n="copo" /><span>{estado.fiesta ? "Quitar la nieve" : "Poner la nieve"}</span>
            </button>
          )}
          <Link to="/clients/select"><Ico n="apps" /><span>Cambiar de espacio</span></Link>
          <button className="salir" onClick={salir}><Ico n="salir" /><span>Cerrar sesión</span></button>
        </div>
        <div className="usuario">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="avatar" referrerPolicy="no-referrer" />
          ) : (
            <span className="avatar">{nombre.charAt(0).toUpperCase()}</span>
          )}
          <div className="usuario-texto"><strong>{nombre}</strong><small>Empire_Life</small></div>
          <button className="boton-icono" onClick={() => set.tema(claro ? "dark" : "light")} title="Cambiar entre modo claro y oscuro" aria-label="Cambiar entre modo claro y oscuro">
            <Ico n={claro ? "tema" : "temaClaro"} />
          </button>
        </div>
      </div>
    </aside>
  );
};

const Shell = () => {
  const { estado, set, aviso, reset, importarFin, avisar, fin, navidad } = useLife();
  const decora = navidad && estado.fiesta;
  const fichero = useRef(null);
  const { pathname } = useLocation();
  const { session } = useOutletContext();
  const seccion = pathname.split("/")[3];
  const detalle = Boolean(seccion);
  const claro = estado.tema === "light";
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setListo(true));
    return () => cancelAnimationFrame(r);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [seccion]);

  return (
    <DetalleCtx.Provider value={detalle}>
      <div className={`life ${listo ? "listo" : ""} ${decora ? "nevado" : ""}`} data-theme={estado.tema}>
        <Lateral detalle={detalle} seccion={seccion} />
        <div style={{ minWidth: 0 }}>
          <div className="movil-barra">
            <Link to="/clients/life" className="movil-marca"><img className="marca-icono" src={logoEmpire} alt="" />Empire<em>_Life</em></Link>
            <div className="movil-acciones">
              <button className="boton-icono" onClick={() => set.tema(claro ? "dark" : "light")} aria-label="Cambiar entre modo claro y oscuro"><Ico n={claro ? "tema" : "temaClaro"} /></button>
              <Link className="boton-icono" to="/clients/select" aria-label="Cambiar de espacio"><Ico n="apps" /></Link>
            </div>
          </div>
          <main className="principal">
            {decora && <Guirnalda />}
            <Outlet context={{ session }} />
            <footer className="pie">
              <span>Empire_Life · {fin ? "Tu plan de finanzas está guardado en tu cuenta" : "Datos de ejemplo"}</span>
              <span>
                <input
                  ref={fichero}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      const doc = JSON.parse(await f.text());
                      if (!valido(doc)) throw new Error("formato");
                      importarFin(doc);
                      avisar("Plan de finanzas importado");
                    } catch {
                      avisar("Ese archivo no es un plan de finanzas válido");
                    }
                  }}
                />
                <button className="enlace" onClick={() => fichero.current?.click()}>Importar plan de finanzas</button>
                {" · "}
                <button className="enlace" onClick={reset}>Borrar lo guardado en este navegador</button>
              </span>
            </footer>
          </main>
        </div>
        {decora && <Nieve claro={claro} />}
        <CalendarConnect />
        <div className={`aviso ${aviso ? "visible" : ""}`} role="status" aria-live="polite">{aviso}</div>
      </div>
    </DetalleCtx.Provider>
  );
};

const LifeLayout = () => {
  const { session } = useOutletContext();
  return (
    <LifeProvider session={session}>
      <Shell />
    </LifeProvider>
  );
};

export default LifeLayout;
