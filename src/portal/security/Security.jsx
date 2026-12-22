import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { CHECKS, GRUPOS, pendientes, puntua, tono } from "./consejos";
import * as api from "./securityApi";
import Actividad from "./Actividad";
import "./security.css";

const VIEJA = 12 * 3600 * 1000;
const fecha = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const Punto = ({ estado }) => <span className={`sec-punto ${estado}`} aria-hidden="true" />;

// The site's own icon; its initial if it cannot be loaded
const Icono = ({ s }) => {
  const [roto, setRoto] = useState("");
  const src = s.ultimo?.icono || `https://${s.dominio}/favicon.ico`;
  if (roto === src) return <span className="sec-icono" aria-hidden="true">{s.dominio[0].toUpperCase()}</span>;
  return <img className="sec-icono" src={src} alt="" referrerPolicy="no-referrer" onError={() => setRoto(src)} />;
};

// Everything about one site: what to fix first, then what is already right
const Ficha = ({ s, revisando, onRevisar, onFecha }) => {
  const checks = s.ultimo?.checks || [];
  const nota = puntua(checks);
  const fallos = pendientes([s]);
  const resto = checks.filter((c) => c.estado === "ok" || c.estado === "sindatos");
  const cuantos = (estado) => checks.filter((c) => c.estado === estado).length;
  return (
    <>
      <Link to="/clients/security">← Todos los sitios</Link>
      <div className="sec-card sec-fila sec-ficha">
        <Icono s={s} />
        <div className="sec-nombre sec-crece">
          <a href={`https://${s.dominio}`} target="_blank" rel="noreferrer">{s.dominio}</a>
          <small>{s.cliente || "Sin cliente"}{s.revisado ? ` · revisado ${fecha(s.revisado)}` : ""}</small>
        </div>
        <div className="sec-recuento">
          <span className="ok">{cuantos("ok")} bien</span>
          <span className="aviso">{cuantos("aviso")} {cuantos("aviso") === 1 ? "aviso" : "avisos"}</span>
          <span className="mal">{cuantos("mal")} {cuantos("mal") === 1 ? "fallo" : "fallos"}</span>
        </div>
        <b className={`sec-nota ${tono(nota)}`}>{nota ?? "—"}</b>
        <button type="button" onClick={() => onRevisar(s.id)} disabled={revisando}>{revisando ? "Revisando…" : "Revisar"}</button>
      </div>

      {!checks.length && <p className="sec-mudo">{revisando ? "Revisando…" : "Sin revisar todavía"}</p>}
      {fallos.length > 0 && (
        <>
          <h2>Para arreglar</h2>
          <div className="sec-rejilla">
            {fallos.map((c) => (
              <article key={c.id} className={`sec-card sec-fallo ${c.estado}`}>
                <h2><Punto estado={c.estado} />{CHECKS[c.id]?.nombre ?? c.id}</h2>
                <div className={c.estado}>{c.valor}</div>
                <p>{CHECKS[c.id]?.riesgo}</p>
                <p className="sec-mudo">{CHECKS[c.id]?.arreglo}</p>
              </article>
            ))}
          </div>
        </>
      )}

      {resto.length > 0 && (
        <>
          <h2>Comprobado</h2>
          <div className="sec-rejilla">
            {GRUPOS.map((g) => {
              const suyos = resto.filter((c) => CHECKS[c.id]?.grupo === g);
              if (!suyos.length) return null;
              return (
                <section key={g} className="sec-card">
                  <h2>{g}</h2>
                  <ul className="sec-bien">
                    {suyos.map((c) => (
                      <li key={c.id}>
                        <span><Punto estado={c.estado} />{CHECKS[c.id].nombre}</span>
                        <span className="sec-valor">{c.valor}</span>
                        <small>{c.estado === "ok" ? CHECKS[c.id].protege : "No se ha podido comprobar."}</small>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      {(checks.some((c) => c.id === "dominio" && c.estado === "sindatos") || s.dominio_caduca) && (
        <label className="sec-card sec-fecha">
          El dominio caduca el
          <input type="date" value={s.dominio_caduca || ""} onChange={(e) => onFecha(s, e.target.value || null)} />
        </label>
      )}
      <Actividad key={s.id} sitio={s.dominio} siteId={s.id} />
    </>
  );
};

const Sitio = ({ s, revisando, onRevisar, onBorrar, onFecha }) => {
  const [seguro, setSeguro] = useState(false);
  const checks = s.ultimo?.checks || [];
  const nota = puntua(checks);
  const sinFecha = checks.some((c) => c.id === "dominio" && c.estado === "sindatos") || s.dominio_caduca;
  return (
    <article className="sec-card">
      <header className="sec-fila">
        <Icono s={s} />
        <div className="sec-nombre sec-crece">
          <Link to={`/clients/security/${s.id}`}>{s.dominio}</Link>
          <small>{s.cliente || "Sin cliente"}{s.revisado ? ` · ${fecha(s.revisado)}` : ""}</small>
        </div>
        <b className={`sec-nota ${tono(nota)}`}>{nota ?? "—"}</b>
      </header>
      <ul>
        {checks.map((c) => (
          <li key={c.id}>
            <span><Punto estado={c.estado} />{CHECKS[c.id]?.nombre ?? c.id}</span>
            <span className="sec-valor">{c.valor}</span>
          </li>
        ))}
        {!checks.length && <li className="sec-mudo">{revisando ? "Revisando…" : "Sin revisar todavía"}</li>}
      </ul>
      {sinFecha && (
        <label className="sec-fecha">
          El dominio caduca el
          <input type="date" value={s.dominio_caduca || ""} onChange={(e) => onFecha(s, e.target.value || null)} />
        </label>
      )}
      <footer className="sec-fila">
        <button type="button" onClick={() => onRevisar(s.id)} disabled={revisando}>Revisar</button>
        <button type="button" className="sec-quitar" onClick={() => (seguro ? onBorrar(s) : setSeguro(true))} onBlur={() => setSeguro(false)}>
          {seguro ? "¿Seguro? Quitar" : "Quitar"}
        </button>
      </footer>
    </article>
  );
};

const Panel = () => {
  const { id } = useParams();
  const [sites, setSites] = useState(undefined); // undefined loading, null no tables
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState("");
  const [nuevo, setNuevo] = useState({ dominio: "", cliente: "" });

  const cargar = useCallback(async () => {
    const { data, error: e } = await api.listarSitios();
    setSites(e ? null : data);
    return e ? null : data;
  }, []);

  const revisar = useCallback(
    async (siteId) => {
      setRevisando(true);
      setError("");
      const { error: e } = await api.revisar(siteId);
      if (e) setError("No se pudo revisar. Comprueba que la función life-security está desplegada.");
      await cargar();
      setRevisando(false);
    },
    [cargar],
  );

  // Check on entry whatever has never been checked or is older than 12 h
  useEffect(() => {
    cargar().then((l) => {
      if (l?.some((s) => !s.revisado || Date.now() - Date.parse(s.revisado) > VIEJA)) revisar();
    });
  }, [cargar, revisar]);

  const anadir = async (e) => {
    e.preventDefault();
    const dominio = api.limpiaDominio(nuevo.dominio);
    if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dominio)) return setError("Escribe un dominio válido, por ejemplo ejemplo.es");
    const { data, error: err } = await api.anadirSitio({ dominio, cliente: nuevo.cliente.trim() });
    if (err) return setError(err.code === "23505" ? "Ese dominio ya está en la lista" : "No se pudo añadir");
    setNuevo({ dominio: "", cliente: "" });
    await cargar();
    revisar(data.id);
  };
  const borrar = async (s) => {
    const { error: e } = await api.borrarSitio(s.id);
    if (e) return setError("No se pudo quitar");
    cargar();
  };
  const ponerFecha = async (s, dominio_caduca) => {
    const { error: e } = await api.actualizarSitio(s.id, { dominio_caduca });
    if (e) return setError("No se pudo guardar la fecha");
    await cargar();
    if (!dominio_caduca || /^20\d\d-/.test(dominio_caduca)) revisar(s.id);
  };

  if (sites === undefined) return <p className="sec-mudo">Cargando…</p>;
  if (sites === null) return <p className="sec-card">Faltan las tablas: ejecuta <code>supabase/sql/security.sql</code> en Supabase.</p>;

  const elegido = id && sites.find((s) => s.id === id);
  if (id && !elegido) return <Navigate to="/clients/security" replace />;
  if (elegido) {
    return (
      <>
        {error && <p className="sec-error" role="alert">{error}</p>}
        <Ficha s={elegido} revisando={revisando} onRevisar={revisar} onFecha={ponerFecha} />
      </>
    );
  }

  const todos = sites.flatMap((s) => s.ultimo?.checks || []);
  const global = puntua(todos);
  const lista = pendientes(sites);

  return (
    <>
      <div className="sec-resumen">
        <div className="sec-card sec-global">
          <b className={tono(global)}>{global ?? "—"}</b>
          <span>de 100</span>
          <button type="button" onClick={() => revisar()} disabled={revisando || !sites.length}>
            {revisando ? "Revisando…" : "Revisar ahora"}
          </button>
        </div>
        <div className="sec-card">
          <h2>Para arreglar{lista.length ? ` (${lista.length})` : ""}</h2>
          {!lista.length && <p className="sec-mudo">{todos.length ? "Nada pendiente." : "Aún no hay revisiones."}</p>}
          <ul className="sec-pendientes">
            {lista.map((p) => {
              const id = `${p.site.id}-${p.id}`;
              return (
                <li key={id}>
                  <button type="button" aria-expanded={abierto === id} onClick={() => setAbierto(abierto === id ? "" : id)}>
                    <span><Punto estado={p.estado} />{CHECKS[p.id]?.nombre ?? p.id}: {p.valor}</span>
                    <span className="sec-valor">{p.site.dominio}</span>
                  </button>
                  {abierto === id && (
                    <div className="sec-como">
                      <p>{CHECKS[p.id]?.riesgo}</p>
                      <p><strong>Cómo arreglarlo:</strong> {CHECKS[p.id]?.arreglo}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {error && <p className="sec-error" role="alert">{error}</p>}

      <div className="sec-rejilla">
        {sites.map((s) => (
          <Sitio key={s.id} s={s} revisando={revisando} onRevisar={revisar} onBorrar={borrar} onFecha={ponerFecha} />
        ))}
      </div>

      <form className="sec-card sec-nuevo" onSubmit={anadir}>
        <input value={nuevo.dominio} onChange={(e) => setNuevo({ ...nuevo, dominio: e.target.value })} placeholder="dominio.es" aria-label="Dominio" />
        <input value={nuevo.cliente} onChange={(e) => setNuevo({ ...nuevo, cliente: e.target.value })} placeholder="Cliente" aria-label="Cliente" />
        <button type="submit">Añadir sitio</button>
      </form>
    </>
  );
};

const Security = () => {
  const [admin, setAdmin] = useState(undefined);
  useEffect(() => {
    api.esAdmin().then(setAdmin);
  }, []);
  if (admin === false) return <Navigate to="/clients/select" replace />;
  return (
    <div className="sec">
      <div className="sec-ancho">
        <header className="sec-fila sec-cabecera">
          <h1>empire_security</h1>
          <Link to="/clients/select">Cambiar de espacio</Link>
        </header>
        {admin && <Panel />}
      </div>
    </div>
  );
};

export default Security;
