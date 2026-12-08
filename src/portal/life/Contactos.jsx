import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { Modal } from "./CuentasUI";
import { PALETA } from "./categorias";
import { Cabecera, Chip, Ico } from "./util.jsx";
import { buscarDirecciones } from "./direccionesApi";
import Telefono from "./Telefono";
import { AgendasDialog } from "./AgendasUI";
import { colorCuenta } from "./CuentasUI";
import { coincideBusqueda, direccionVacia, enlaceMapa, enlaceWhatsapp, fusionaContactos, iniciales, normaliza, parseVcf, sinTildes, textoDireccion } from "./contactosUtil";

const ETIQUETAS = ["Casa", "Trabajo", "Otra"];
const hayDatos = (d) => [d.calle, d.cp, d.ciudad, d.provincia, d.pais].some((x) => x && x.trim());

// A stable colour per person, from their name
const colorDe = (nombre) => {
  const k = sinTildes(nombre);
  let h = 0;
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return PALETA[h % PALETA.length];
};
const Avatar = ({ c }) => <span className="ct-avatar" style={{ background: colorDe(c.nombre) }}>{iniciales(c.nombre)}</span>;

const Acciones = ({ c }) => {
  const wa = enlaceWhatsapp(c.movil);
  const dir = c.direcciones.find(hayDatos);
  return (
    <span className="ct-acciones" onClick={(e) => e.stopPropagation()}>
      {c.movil && <a href={`tel:${c.movil.replace(/\s/g, "")}`} title={`Llamar a ${c.nombre}`} aria-label={`Llamar a ${c.nombre}`}><Ico n="telefono" /></a>}
      {wa && <a href={wa} target="_blank" rel="noreferrer" title="WhatsApp" aria-label={`WhatsApp a ${c.nombre}`} className="ct-wa">W</a>}
      {dir && <a href={enlaceMapa(dir)} target="_blank" rel="noreferrer" title="Ver en el mapa" aria-label={`Ver la dirección de ${c.nombre} en el mapa`}><Ico n="casa" /></a>}
    </span>
  );
};

// ── One postal address. Typing the street offers suggestions that fill in the rest ───────
const Direccion = ({ d, onCambia, onQuitar }) => {
  const [sug, setSug] = useState([]);
  const [estado, setEstado] = useState(""); // "" | "buscando" | "sin" | "error"
  const timer = useRef();
  const ctl = useRef();
  useEffect(() => () => {
    clearTimeout(timer.current);
    ctl.current?.abort();
  }, []);

  const escribe = (e) => {
    const v = e.target.value;
    onCambia({ calle: v });
    clearTimeout(timer.current);
    ctl.current?.abort();
    if (v.trim().length < 5) {
      setSug([]);
      setEstado("");
      return;
    }
    setEstado("buscando");
    timer.current = setTimeout(async () => {
      ctl.current = new AbortController();
      try {
        const r = await buscarDirecciones(v, ctl.current.signal);
        setSug(r);
        setEstado(r.length ? "" : "sin");
      } catch (err) {
        if (err.name !== "AbortError") setEstado("error");
      }
    }, 900);
  };
  const elige = (s) => {
    onCambia({ calle: s.calle, cp: s.cp, ciudad: s.ciudad, provincia: s.provincia, pais: s.pais });
    setSug([]);
    setEstado("");
  };

  return (
    <div className="ct-direccion">
      <div className="ct-dir-cab">
        <select value={d.etiqueta} onChange={(e) => onCambia({ etiqueta: e.target.value })} aria-label="Tipo de dirección">
          {ETIQUETAS.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button type="button" className="tarea-borrar" style={{ opacity: 1 }} onClick={onQuitar} aria-label="Quitar esta dirección" title="Quitar esta dirección">×</button>
      </div>
      <div className="ct-calle">
        <label>Calle y número
          <input value={d.calle} onChange={escribe} onBlur={() => setTimeout(() => setSug([]), 150)} placeholder="Empieza a escribir: Calle Mayor 1, Zamora…" autoComplete="off" />
        </label>
        {sug.length > 0 && (
          <ul className="ct-sug" role="listbox">
            {sug.map((s) => (
              <li key={s.id} role="option" onMouseDown={(e) => { e.preventDefault(); elige(s); }}>{s.etiqueta}</li>
            ))}
          </ul>
        )}
        {estado && <small className="ct-estado">{estado === "buscando" ? "Buscando sugerencias…" : estado === "sin" ? "Sin sugerencias: rellena los campos a mano." : "No se pudo buscar ahora: rellena los campos a mano."}</small>}
      </div>
      <label>Piso, puerta, otros datos<input value={d.extra} onChange={(e) => onCambia({ extra: e.target.value })} placeholder="2ºB, escalera izquierda…" autoComplete="off" /></label>
      <div className="ct-cuatro">
        <label>Código postal<input value={d.cp} onChange={(e) => onCambia({ cp: e.target.value })} inputMode="numeric" maxLength={10} autoComplete="off" /></label>
        <label>Ciudad<input value={d.ciudad} onChange={(e) => onCambia({ ciudad: e.target.value })} autoComplete="off" /></label>
        <label>Provincia<input value={d.provincia} onChange={(e) => onCambia({ provincia: e.target.value })} autoComplete="off" /></label>
        <label>País<input value={d.pais} onChange={(e) => onCambia({ pais: e.target.value })} autoComplete="off" /></label>
      </div>
    </div>
  );
};

// ── One contact: name, mobile and as many addresses as needed ────────────────────────────
const ContactoDialog = ({ abierto, onClose, contacto, agendas, agendaInicial, onGuarda, onBorra }) => {
  const { avisar } = useLife();
  const nuevo = !contacto;
  const [f, setF] = useState({ nombre: "", movil: "", direcciones: [], agendaId: "" });
  const [borrando, setBorrando] = useState(false);
  const [vistoPara, setVistoPara] = useState(null);

  // reset the form each time the dialog opens for a different contact
  const clave = abierto ? (contacto?.id || "nuevo") : null;
  if (clave !== vistoPara) {
    setVistoPara(clave);
    if (abierto) {
      const n = contacto ? normaliza(contacto) : { nombre: "", movil: "", direcciones: [] };
      setF({ nombre: n.nombre, movil: n.movil, direcciones: n.direcciones.length ? n.direcciones.map((d) => ({ ...d })) : [direccionVacia()], agendaId: contacto?.agendaId || agendaInicial || agendas[0]?.id || "" });
      setBorrando(false);
    }
  }
  const cambia = (id, patch) => setF((x) => ({ ...x, direcciones: x.direcciones.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));

  const guarda = (ev) => {
    ev.preventDefault();
    const nombre = f.nombre.trim();
    if (!nombre) return avisar("Pon al menos un nombre");
    const datos = { nombre, movil: f.movil.trim(), direcciones: f.direcciones.filter(hayDatos).map((d) => ({ ...d, calle: d.calle.trim(), extra: d.extra.trim(), cp: d.cp.trim(), ciudad: d.ciudad.trim(), provincia: d.provincia.trim(), pais: d.pais.trim() })) };
    onGuarda(contacto, datos, f.agendaId);
    onClose();
  };
  const borra = () => {
    if (!borrando) return setBorrando(true);
    onBorra(contacto);
    onClose();
  };

  return (
    <Modal abierto={abierto} onClose={onClose} ancho="xl">
      <form method="dialog" onSubmit={guarda}>
        <h3>{nuevo ? "Nuevo contacto" : "Contacto"}</h3>
        <div className="ct-dos">
          <label>Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={60} autoComplete="off" name="ct-nombre" /></label>
          <Telefono key={clave} valor={f.movil} onCambia={(v) => setF((x) => ({ ...x, movil: v }))} />
        </div>
        {agendas.length > 1 && (
          <label>Agenda
            <select value={f.agendaId} onChange={(e) => setF({ ...f, agendaId: e.target.value })}>
              {agendas.map((a) => <option key={a.id} value={a.id}>{a.nombre}{(a.miembros || []).length > 1 ? " (compartida)" : ""}</option>)}
            </select>
          </label>
        )}
        <h4 className="ct-titulo">Direcciones postales</h4>
        {f.direcciones.map((d) => (
          <Direccion key={d.id} d={d} onCambia={(patch) => cambia(d.id, patch)} onQuitar={() => setF((x) => ({ ...x, direcciones: x.direcciones.filter((y) => y.id !== d.id) }))} />
        ))}
        <button type="button" className="boton boton-suave" onClick={() => setF((x) => ({ ...x, direcciones: [...x.direcciones, direccionVacia()] }))}><Ico n="mas" />Añadir otra dirección</button>
        <p className="nota-pie" style={{ marginBottom: 6 }}>Las sugerencias de dirección vienen de OpenStreetMap: solo se envía lo que escribes en «Calle y número».</p>
        <div className="modal-botones">
          {!nuevo && <button type="button" className="boton boton-suave" onClick={borra} style={{ color: "var(--rojo)" }}>{borrando ? "¿Seguro? Borrar" : "Borrar"}</button>}
          <button type="button" className="boton boton-suave" onClick={onClose}>Cancelar</button>
          <button type="submit" className="boton boton-fuerte">Guardar</button>
        </div>
      </form>
    </Modal>
  );
};

// What the card and the page share: the list of contacts, the open dialog and the .vcf import.
// With the agenda tables it reads and writes rows of the selected agendas (shared ones included);
// without them (SQL not run yet) it keeps using the old private document.
const useAgenda = () => {
  const { contactos, agendasApi, avisar } = useLife();
  const { agendas, contactos: filas, cargarContactos, crearAgenda, anadirContactos, editarContacto, quitarContacto } = agendasApi;
  const modo = Array.isArray(agendas);
  const lista_agendas = modo ? agendas : [];
  const ids = useMemo(() => lista_agendas.map((a) => a.id), [lista_agendas]);
  const [selManual, setSelManual] = useState(null); // agenda ids shown; null = all
  const sel = useMemo(() => (selManual ? selManual.filter((id) => ids.includes(id)) : ids), [selManual, ids]);
  const todasSel = sel.length === ids.length;
  const selClave = sel.join(",");
  useEffect(() => {
    if (sel.length) cargarContactos(sel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selClave, cargarContactos]);

  const lista = useMemo(() => {
    if (!modo) return contactos.doc.contactos.map(normaliza);
    return sel.flatMap((id) => {
      const ag = lista_agendas.find((a) => a.id === id);
      return (filas[id] || []).map((r) => ({ ...normaliza({ id: r.id, nombre: r.nombre, movil: r.movil, direcciones: r.direcciones, creado: r.created_at }), agendaId: id, agendaNombre: ag?.nombre, agendaColor: ag?.color }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, contactos.doc.contactos, filas, selClave, lista_agendas]);

  const [dlg, setDlg] = useState(null); // "nuevo" | contact being edited
  const [agendasDlg, setAgendasDlg] = useState(false);
  const fichero = useRef(null);

  // the agenda a new contact goes to: the one on screen, else the first (created on the spot if none)
  const agendaDestino = async () => {
    if (sel.length === 1) return sel[0];
    if (lista_agendas.length) return lista_agendas[0].id;
    const a = await crearAgenda({ nombre: "Mis contactos", color: "coral" });
    return a?.id || null;
  };

  const guarda = async (c, datos, agendaId) => {
    if (!modo) {
      if (c) contactos.editar((d) => ({ ...d, contactos: d.contactos.map((x) => (x.id === c.id ? { id: x.id, creado: x.creado, ...datos } : x)) }));
      else contactos.editar((d) => ({ ...d, contactos: [...d.contactos, { id: "k" + Date.now().toString(36), creado: new Date().toISOString(), ...datos }] }));
      return avisar(c ? "Contacto guardado" : "Contacto guardado");
    }
    if (c) {
      await editarContacto(c.agendaId, c.id, { nombre: datos.nombre, movil: datos.movil, direcciones: datos.direcciones, agenda_id: agendaId || c.agendaId });
      return avisar("Contacto guardado");
    }
    const destino = agendaId || (await agendaDestino());
    if (!destino) return;
    if (await anadirContactos(destino, [datos])) avisar("Contacto guardado");
  };
  const borra = async (c) => {
    if (!modo) contactos.editar((d) => ({ ...d, contactos: d.contactos.filter((x) => x.id !== c.id) }));
    else await quitarContacto(c.agendaId, c.id);
    avisar("Contacto borrado");
  };
  const importa = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    const leidos = parseVcf(await f.text());
    if (!leidos.length) return avisar("No encuentro contactos en ese archivo: sube un .vcf exportado de tu agenda");
    if (!modo) {
      const anadidos = fusionaContactos(contactos.doc.contactos, leidos);
      if (anadidos.length) contactos.editar((d) => ({ ...d, contactos: [...d.contactos, ...anadidos] }));
      return avisar(anadidos.length ? `Importados ${anadidos.length} contactos` : "Esos contactos ya estaban en tu agenda");
    }
    const destino = await agendaDestino();
    if (!destino) return;
    const yaEstan = (filas[destino] || []).map((r) => normaliza({ nombre: r.nombre, movil: r.movil }));
    const anadidos = fusionaContactos(yaEstan, leidos);
    if (!anadidos.length) return avisar("Esos contactos ya estaban en la agenda");
    const hechos = await anadirContactos(destino, anadidos);
    if (hechos) {
      const nombre = lista_agendas.find((a) => a.id === destino)?.nombre || "tu agenda";
      avisar(`Importados ${hechos.length} contactos en «${nombre}»${leidos.length > hechos.length ? ` (${leidos.length - hechos.length} ya estaban)` : ""}`);
    }
  };
  return { lista, agendas: lista_agendas, modo, sel, setSelManual, todasSel, agendaInicial: sel.length === 1 ? sel[0] : "", dlg, setDlg, agendasDlg, setAgendasDlg, fichero, importa, guarda, borra };
};

const BotonImportar = ({ fichero, importa }) => (
  <>
    <input ref={fichero} type="file" accept=".vcf,text/vcard,text/x-vcard" hidden onChange={importa} />
    <button className="boton boton-suave" onClick={() => fichero.current?.click()}><Ico n="mas" />Importar (.vcf)</button>
  </>
);

const Fila = ({ c, onAbrir, varias = false }) => {
  const dir = c.direcciones.find(hayDatos);
  const mas = c.direcciones.filter(hayDatos).length - 1;
  return (
    <li onClick={() => onAbrir(c)}>
      <Avatar c={c} />
      <span className="ct-nombre">
        <b>{c.nombre}</b>
        <small>{[c.movil, dir && textoDireccion(dir)].filter(Boolean).join(" · ") || "Sin móvil ni dirección"}</small>
      </span>
      <span className="ct-meta">
        {varias && c.agendaNombre && <span className="chip"><i className="cuenta-punto" style={{ background: colorCuenta(c.agendaColor) }} />{c.agendaNombre}</span>}
        {mas > 0 && <span className="chip">+{mas} {mas === 1 ? "dirección" : "direcciones"}</span>}
      </span>
      <Acciones c={c} />
    </li>
  );
};

// ── Dashboard card: a quick lookup ───────────────────────────────────────────────────────
export const ContactosCard = () => {
  const ag = useAgenda();
  const { lista, dlg, setDlg, fichero, importa } = ag;
  const [q, setQ] = useState("");
  const recientes = useMemo(() => [...lista].sort((a, b) => String(b.creado || "").localeCompare(String(a.creado || ""))).slice(0, 4), [lista]);
  const resultados = q.trim() ? lista.filter((c) => coincideBusqueda(c, q)).slice(0, 5) : recientes;
  const conDireccion = lista.filter((c) => c.direcciones.some(hayDatos)).length;

  return (
    <Tarjeta id="contactos" className="t-contactos">
      <Cabecera icono="contactos" titulo="Contactos">
        {lista.length > 0 && <Chip>{lista.length} {lista.length === 1 ? "contacto" : "contactos"}</Chip>}
        <button className="boton boton-fuerte" onClick={() => setDlg("nuevo")}><Ico n="mas" />Contacto</button>
      </Cabecera>
      {lista.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="contactos" />
          <p><b>Tu agenda está vacía.</b> Guarda el móvil y las direcciones postales de la gente que te importa. Puedes añadir a mano o importar un archivo .vcf de tu iPhone o de Google.</p>
          <div className="modal-botones" style={{ justifyContent: "center", marginTop: 0 }}>
            <BotonImportar fichero={fichero} importa={importa} />
          </div>
        </div>
      ) : (
        <>
          <input className="ct-buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un nombre, móvil o dirección…" aria-label="Buscar contactos" autoComplete="off" />
          {resultados.length ? (
            <ul className="ct-lista ct-compacta">{resultados.map((c) => <Fila key={c.id} c={c} onAbrir={setDlg} />)}</ul>
          ) : (
            <p className="tarea-vacio">Nadie coincide con esa búsqueda.</p>
          )}
          <p className="nota-pie">{conDireccion} con dirección postal · <Link to="/clients/life/contactos" className="t-enlace"><b>Abrir la agenda completa</b></Link></p>
        </>
      )}
      <ContactoDialog abierto={Boolean(dlg)} onClose={() => setDlg(null)} contacto={dlg && dlg !== "nuevo" ? dlg : null} agendas={ag.agendas} agendaInicial={ag.agendaInicial} onGuarda={ag.guarda} onBorra={ag.borra} />
    </Tarjeta>
  );
};

// ── Full page: search and the alphabetical list ──────────────────────────────────────────
export const Contactos = () => {
  const ag = useAgenda();
  const { lista, dlg, setDlg, fichero, importa } = ag;
  const [q, setQ] = useState("");
  const visibles = useMemo(() => lista.filter((c) => coincideBusqueda(c, q)).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })), [lista, q]);
  const letras = {};
  visibles.forEach((c) => {
    const l = sinTildes(c.nombre).charAt(0).toUpperCase();
    (letras[/[A-Z]/.test(l) ? l : "#"] ||= []).push(c);
  });

  return (
    <Tarjeta id="contactos" className="t-contactos">
      <Cabecera icono="contactos" titulo="Contactos">
        {lista.length > 0 && <Chip>{visibles.length === lista.length ? lista.length : `${visibles.length} de ${lista.length}`}</Chip>}
        <div className="t-acciones">
          <BotonImportar fichero={fichero} importa={importa} />
          <button className="boton boton-fuerte" onClick={() => setDlg("nuevo")}><Ico n="mas" />Contacto</button>
        </div>
      </Cabecera>
      {ag.modo && (
        <div className="hist-cuentas" aria-label="Agenda">
          {ag.agendas.length > 0 && (
            <>
              <button aria-pressed={ag.todasSel} onClick={() => ag.setSelManual(null)}>Todas las agendas</button>
              {ag.agendas.map((a) => (
                <button
                  key={a.id}
                  aria-pressed={!ag.todasSel && ag.sel.includes(a.id)}
                  onClick={() => ag.setSelManual(ag.todasSel ? [a.id] : ag.sel.includes(a.id) ? (ag.sel.length > 1 ? ag.sel.filter((x) => x !== a.id) : ag.sel) : [...ag.sel, a.id])}
                >
                  <i className="cuenta-punto" style={{ background: colorCuenta(a.color) }} />
                  {a.nombre}{(a.miembros || []).length > 1 ? " · compartida" : ""}
                </button>
              ))}
            </>
          )}
          <button onClick={() => ag.setAgendasDlg(true)}><Ico n="mas" />{ag.agendas.length ? "Agendas y compartir" : "Crear agenda"}</button>
        </div>
      )}
      {!ag.modo && <p className="nota-pie" style={{ marginTop: 0 }}>Para tener varias agendas y compartirlas con otra persona, ejecuta <b>life_agendas.sql</b> en Supabase. Mientras tanto la agenda es solo tuya.</p>}
      {lista.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="contactos" />
          <p><b>Tu agenda está vacía.</b> Añade a alguien con «+ Contacto» o importa un archivo .vcf de tu iPhone, Google u Outlook. Los contactos se quedan en tu cuenta, no en el navegador.</p>
        </div>
      ) : (
        <>
          <input className="ct-buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, móvil o cualquier parte de una dirección…" aria-label="Buscar contactos" autoComplete="off" />
          {visibles.length === 0 ? (
            <p className="tarea-vacio">Nadie coincide con esa búsqueda.</p>
          ) : (
            Object.keys(letras).sort().map((l) => (
              <section key={l} className="ct-seccion">
                <h3 className="hist-h">{l}</h3>
                <ul className="ct-lista">{letras[l].map((c) => <Fila key={c.id} c={c} onAbrir={setDlg} varias={ag.agendas.length > 1} />)}</ul>
              </section>
            ))
          )}
        </>
      )}
      <ContactoDialog abierto={Boolean(dlg)} onClose={() => setDlg(null)} contacto={dlg && dlg !== "nuevo" ? dlg : null} agendas={ag.agendas} agendaInicial={ag.agendaInicial} onGuarda={ag.guarda} onBorra={ag.borra} />
      <AgendasDialog abierto={ag.agendasDlg} onClose={() => ag.setAgendasDlg(false)} />
    </Tarjeta>
  );
};
