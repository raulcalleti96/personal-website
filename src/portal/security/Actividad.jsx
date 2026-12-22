import { useCallback, useEffect, useState } from "react";
import { actividad, informe } from "./securityApi";

const TIPOS = {
  visita: "Visita",
  entrar_google: "Pulsó entrar con Google",
  entrar_email: "Intentó entrar con correo",
  fallo_email: "Contraseña incorrecta",
  contacto: "Envió el formulario",
  formulario: "Envió un formulario",
  contacto_bot: "Bot en el formulario",
  contacto_rechazado: "Formulario rechazado",
};
const ALERTA = ["fallo_email", "contacto_bot", "contacto_rechazado"];

const fecha = (iso) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

// "Chrome · Mac" from a user-agent string
const aparato = (ua = "") => {
  if (!ua) return "—";
  if (/bot|crawl|spider|curl|wget|python|headless/i.test(ua)) return "Robot";
  const nav = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Otro";
  const so = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "?";
  return `${nav} · ${so}`;
};

const Tabla = ({ titulo, cabeceras, filas, vacio = "Nada todavía." }) => (
  <section className="sec-card">
    <h2>{titulo}</h2>
    {!filas.length ? (
      <p className="sec-mudo">{vacio}</p>
    ) : (
      <div className="sec-tabla">
        <table>
          <thead>
            <tr>{cabeceras.map((c) => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {filas.map(({ id, alerta, celdas }) => (
              <tr key={id} className={alerta ? "aviso" : ""}>{celdas.map((v, i) => <td key={cabeceras[i]}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

// Sessions, users and database of a Supabase project
const Proyecto = ({ p, mensajes }) => (
  <>
    <Tabla
      titulo="Sesiones abiertas"
      cabeceras={["Usuario", "IP", "Aparato", "Inicio"]}
      filas={p.sesiones.map((s, i) => ({ id: i, celdas: [s.email, s.ip || "—", aparato(s.agente), fecha(s.inicio)] }))}
    />
    <div className="sec-dos">
      <Tabla titulo="Usuarios con cuenta" cabeceras={["Usuario", "Entra con", "Último acceso"]} filas={p.usuarios.map((u, i) => ({ id: i, celdas: [u.email, u.via || "—", fecha(u.ultimo)] }))} />
      <section className="sec-card">
        <h2>Base de datos</h2>
        <p>{p.base.mb} MB · {p.base.conexiones} conexiones abiertas · {p.base.tablas} tablas</p>
        <p className={p.base.sin_rls.length ? "mal" : "ok"}>
          {p.base.sin_rls.length ? `Tablas sin protección (RLS): ${p.base.sin_rls.join(", ")}` : "Todas las tablas tienen protección (RLS)."}
        </p>
        {p.base.abiertas && (
          <p className={p.base.abiertas.length ? "aviso" : "ok"}>
            {p.base.abiertas.length ? `Cualquiera puede leer sin iniciar sesión: ${p.base.abiertas.join(", ")}` : "Ninguna tabla se puede leer sin iniciar sesión."}
          </p>
        )}
        {p.base.buckets_publicos?.length > 0 && <p className="aviso">Carpetas de archivos públicas: {p.base.buckets_publicos.join(", ")}</p>}
        {mensajes !== undefined && <p className="sec-mudo">{mensajes} mensajes del formulario en 30 días.</p>}
      </section>
    </div>
  </>
);

// The report of a client's project, if one is set up for the site
const Informe = ({ siteId }) => {
  const [r, setR] = useState(null);
  useEffect(() => {
    informe(siteId).then(({ data }) => setR(data));
  }, [siteId]);
  if (!r?.configurado) return null;
  if (r.error) return <p className="sec-card sec-error">No se pudo leer su base de datos: {r.error}</p>;
  return <Proyecto p={r.datos} />;
};

const Actividad = ({ sitio, siteId }) => {
  const [d, setD] = useState(undefined); // undefined loading, null not set up
  const cargar = useCallback(async () => {
    const { data, error } = await actividad(sitio);
    setD(error ? null : data);
  }, [sitio]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  if (d === undefined) return <p className="sec-mudo">Cargando actividad…</p>;
  if (d === null) return <p className="sec-card">No se puede leer la actividad: ejecuta <code>supabase/sql/security_multisite.sql</code> en Supabase.</p>;

  const r = d.resumen;
  const cifras = [
    ["Visitas 24 h", r.visitas24h],
    ["Visitas 7 días", r.visitas7d],
    ["IP distintas 7 días", r.ips7d],
    ["Contraseñas fallidas", r.fallos7d],
    ["Formularios bloqueados", r.bots7d],
  ];

  return (
    <>
      <header className="sec-fila">
        <h2>Actividad</h2>
        <button type="button" onClick={cargar}>Actualizar</button>
      </header>
      <div className="sec-cifras">
        {cifras.map(([nombre, n]) => (
          <div key={nombre} className="sec-card">
            <b>{n}</b>
            <span className="sec-mudo">{nombre}</span>
          </div>
        ))}
      </div>
      <Tabla
        titulo="Últimos movimientos"
        vacio="Sin registros. Esta web todavía no envía su actividad, o no ha tenido visitas."
        cabeceras={["Cuándo", "Qué", "Página", "IP", "País", "Aparato", "Viene de"]}
        filas={d.eventos.map((e) => ({
          id: e.id,
          alerta: ALERTA.includes(e.tipo),
          celdas: [fecha(e.ts), TIPOS[e.tipo] || e.tipo, e.ruta, e.ip || "—", e.pais || "—", aparato(e.agente), e.origen || "—"],
        }))}
      />
      <div className="sec-dos">
        <Tabla titulo="IP más activas (7 días)" cabeceras={["IP", "País", "Veces", "Última"]} filas={d.ips.map((x) => ({ id: x.ip, celdas: [x.ip, x.pais || "—", x.n, fecha(x.ultima)] }))} />
        <Tabla titulo="Páginas más vistas (7 días)" cabeceras={["Página", "Visitas"]} filas={d.rutas.map((x) => ({ id: x.ruta, celdas: [x.ruta, x.n] }))} />
      </div>
      {d.base ? <Proyecto p={d} mensajes={d.base.mensajes30d} /> : <Informe siteId={siteId} />}
    </>
  );
};

export default Actividad;
