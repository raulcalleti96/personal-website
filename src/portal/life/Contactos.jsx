import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLife } from "./LifeContext";
import { Tarjeta } from "./Tarjeta";
import { Modal } from "./CuentasUI";
import { PALETA } from "./categorias";
import { Cabecera, Chip, Ico, cuando, desdeIso, diasEntre, iso } from "./util.jsx";
import { coincideBusqueda, enlaceWhatsapp, fusionaContactos, iniciales, parseVcf, proximoCumple, sinTildes, textoCumple } from "./contactosUtil";

const GRUPOS_BASE = ["Familia", "Amigos", "Pareja", "Trabajo", "Otros"];
const FRECUENCIAS = [[0, "Sin recordatorio"], [7, "Cada semana"], [14, "Cada 2 semanas"], [30, "Cada mes"], [60, "Cada 2 meses"], [90, "Cada 3 meses"]];

// Colour of a person: from their group (or their name when they have none), stable between visits
const colorDe = (c) => {
  const k = sinTildes(c.grupo || c.nombre);
  let h = 0;
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return PALETA[h % PALETA.length];
};

const Avatar = ({ c }) => <span className="ct-avatar" style={{ background: colorDe(c) }}>{iniciales(c.nombre)}</span>;

const Acciones = ({ c }) => {
  const wa = enlaceWhatsapp(c.telefono);
  return (
    <span className="ct-acciones" onClick={(e) => e.stopPropagation()}>
      {c.telefono && <a href={`tel:${c.telefono.replace(/\s/g, "")}`} title={`Llamar a ${c.nombre}`} aria-label={`Llamar a ${c.nombre}`}><Ico n="telefono" /></a>}
      {wa && <a href={wa} target="_blank" rel="noreferrer" title="WhatsApp" aria-label={`WhatsApp a ${c.nombre}`} className="ct-wa">W</a>}
      {c.email && <a href={`mailto:${c.email}`} title={`Escribir a ${c.nombre}`} aria-label={`Escribir a ${c.nombre}`}><Ico n="correo" /></a>}
    </span>
  );
};

// ── One contact: create, edit, mark "talked today", delete ───────────────────────────────
const ContactoDialog = ({ abierto, onClose, contacto, grupos }) => {
  const { contactos, HOY, avisar } = useLife();
  const nuevo = !contacto;
  const vacio = { nombre: "", telefono: "", email: "", empresa: "", cumple: "", grupo: "", notas: "", favorito: false, cada: 0 };
  const [f, setF] = useState(vacio);
  const [borrando, setBorrando] = useState(false);
  const [vistoPara, setVistoPara] = useState(null);

  // reset the form each time the dialog opens for a different contact
  const clave = abierto ? (contacto?.id || "nuevo") : null;
  if (clave !== vistoPara) {
    setVistoPara(clave);
    if (abierto) {
      setF(contacto ? { ...vacio, ...contacto, cada: contacto.cada || 0 } : vacio);
      setBorrando(false);
    }
  }
  const campo = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const guarda = (ev) => {
    ev.preventDefault();
    const nombre = f.nombre.trim();
    if (!nombre) return avisar("Pon al menos un nombre");
    const datos = { nombre, telefono: f.telefono.trim(), email: f.email.trim(), empresa: f.empresa.trim(), cumple: f.cumple, grupo: f.grupo.trim(), notas: f.notas.trim(), favorito: Boolean(f.favorito), cada: Number(f.cada) || null };
    if (nuevo) {
      contactos.editar((d) => ({ ...d, contactos: [...d.contactos, { id: "k" + Date.now().toString(36), ultima: null, creado: new Date().toISOString(), ...datos }] }));
      avisar("Contacto guardado");
    } else {
      contactos.editar((d) => ({ ...d, contactos: d.contactos.map((c) => (c.id === contacto.id ? { ...c, ...datos } : c)) }));
    }
    onClose();
  };
  const hablado = () => {
    contactos.editar((d) => ({ ...d, contactos: d.contactos.map((c) => (c.id === contacto.id ? { ...c, ultima: iso(HOY) } : c)) }));
    avisar(`Apuntado: has hablado hoy con ${contacto.nombre}`);
    onClose();
  };
  const borra = () => {
    if (!borrando) return setBorrando(true);
    contactos.editar((d) => ({ ...d, contactos: d.contactos.filter((c) => c.id !== contacto.id) }));
    avisar("Contacto borrado");
    onClose();
  };

  return (
    <Modal abierto={abierto} onClose={onClose} ancho={false}>
      <form method="dialog" onSubmit={guarda}>
        <h3>{nuevo ? "Nuevo contacto" : "Contacto"}</h3>
        <label>Nombre<input value={f.nombre} onChange={campo("nombre")} required maxLength={60} autoComplete="off" /></label>
        <div className="ct-dos">
          <label>Teléfono<input value={f.telefono} onChange={campo("telefono")} inputMode="tel" maxLength={25} placeholder="600 000 000" autoComplete="off" /></label>
          <label>Correo<input type="email" value={f.email} onChange={campo("email")} maxLength={80} autoComplete="off" /></label>
        </div>
        <label>Empresa o trabajo<input value={f.empresa} onChange={campo("empresa")} maxLength={60} autoComplete="off" /></label>
        <div className="ct-dos">
          <label>Cumpleaños<input type="date" value={/^\d{4}-/.test(f.cumple) ? f.cumple : ""} onChange={campo("cumple")} /></label>
          <label>Grupo
            <input value={f.grupo} onChange={campo("grupo")} list="ct-grupos" maxLength={24} placeholder="Familia, Amigos…" autoComplete="off" />
            <datalist id="ct-grupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
          </label>
        </div>
        <label>Quiero hablar con esta persona
          <select value={f.cada} onChange={campo("cada")}>{FRECUENCIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        </label>
        <label>Notas<textarea value={f.notas} onChange={campo("notas")} rows={3} maxLength={500} /></label>
        <label className="mov-todos"><input type="checkbox" checked={f.favorito} onChange={campo("favorito")} /> Favorito</label>
        {!nuevo && (
          <p className="nota-pie" style={{ margin: "0 0 12px" }}>
            {contacto.ultima ? <>Última vez que hablasteis: <b>{cuando(diasEntre(HOY, desdeIso(contacto.ultima)), HOY)}</b>. </> : "Aún no has apuntado cuándo hablasteis. "}
            <button type="button" className="enlace" onClick={hablado}>Hoy he hablado con {contacto.nombre.split(" ")[0]}</button>
          </p>
        )}
        <div className="modal-botones">
          {!nuevo && <button type="button" className="boton boton-suave" onClick={borra} style={{ color: "var(--rojo)" }}>{borrando ? "¿Seguro? Borrar" : "Borrar"}</button>}
          <button type="button" className="boton boton-suave" onClick={onClose}>Cancelar</button>
          <button type="submit" className="boton boton-fuerte">Guardar</button>
        </div>
      </form>
    </Modal>
  );
};

// Everything the two views share: the list, the groups, the dialogs and the import
const useAgenda = () => {
  const { contactos, HOY, avisar } = useLife();
  const lista = contactos.doc.contactos;
  const [dlg, setDlg] = useState(null); // "nuevo" | contact being edited
  const fichero = useRef(null);
  const grupos = useMemo(() => [...new Set([...GRUPOS_BASE, ...lista.map((c) => c.grupo).filter(Boolean)])], [lista]);
  const importa = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    const leidos = parseVcf(await f.text());
    if (!leidos.length) return avisar("No encuentro contactos en ese archivo: sube un .vcf exportado de tu agenda");
    const anadidos = fusionaContactos(lista, leidos);
    if (anadidos.length) contactos.editar((d) => ({ ...d, contactos: [...d.contactos, ...anadidos] }));
    avisar(anadidos.length ? `Importados ${anadidos.length} contactos${leidos.length > anadidos.length ? ` (${leidos.length - anadidos.length} ya estaban)` : ""}` : "Esos contactos ya estaban en tu agenda");
  };
  return { lista, HOY, dlg, setDlg, fichero, grupos, importa };
};

const BotonesImportar = ({ fichero, importa }) => (
  <>
    <input ref={fichero} type="file" accept=".vcf,text/vcard,text/x-vcard" hidden onChange={importa} />
    <button className="boton boton-suave" onClick={() => fichero.current?.click()}><Ico n="mas" />Importar (.vcf)</button>
  </>
);

// ── Dashboard card: who to talk to, upcoming birthdays, a way in ──────────────────────────
export const ContactosCard = () => {
  const { lista, HOY, dlg, setDlg, fichero, grupos, importa } = useAgenda();
  const cumples = lista.map((c) => ({ c, p: proximoCumple(c, HOY) })).filter((x) => x.p && x.p.dias <= 30).sort((a, b) => a.p.dias - b.p.dias).slice(0, 4);
  const tocan = lista
    .filter((c) => c.cada && (!c.ultima || diasEntre(desdeIso(c.ultima), HOY) > c.cada))
    .map((c) => ({ c, tarde: c.ultima ? diasEntre(desdeIso(c.ultima), HOY) - c.cada : 999 }))
    .sort((a, b) => b.tarde - a.tarde)
    .slice(0, 4);
  const favoritos = lista.filter((c) => c.favorito).slice(0, 8);

  return (
    <Tarjeta id="contactos" className="t-contactos">
      <Cabecera icono="contactos" titulo="Contactos">
        {lista.length > 0 && <Chip>{lista.length} {lista.length === 1 ? "contacto" : "contactos"}</Chip>}
        <button className="boton boton-fuerte" onClick={() => setDlg("nuevo")}><Ico n="mas" />Contacto</button>
      </Cabecera>
      {lista.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="contactos" />
          <p><b>Tu agenda está vacía.</b> Añade a alguien, o importa tus contactos del iPhone o de Google (un archivo .vcf) y los tendrás aquí con su cumpleaños y cuándo hablasteis por última vez.</p>
          <div className="modal-botones" style={{ justifyContent: "center", marginTop: 0 }}>
            <BotonesImportar fichero={fichero} importa={importa} />
          </div>
        </div>
      ) : (
        <>
          {favoritos.length > 0 && (
            <div className="ct-favoritos">
              {favoritos.map((c) => <button key={c.id} className="ct-fav" onClick={() => setDlg(c)} title={c.nombre}><Avatar c={c} /><small>{c.nombre.split(" ")[0]}</small></button>)}
            </div>
          )}
          {cumples.length > 0 && (
            <div className="ct-bloque">
              <h3 className="hist-h"><Ico n="regalo" /> Próximos cumpleaños</h3>
              <ul className="ct-mini">
                {cumples.map(({ c, p }) => (
                  <li key={c.id} onClick={() => setDlg(c)}>
                    <Avatar c={c} /><span>{c.nombre}{p.edad ? <small> · {p.edad} años</small> : null}</span>
                    <b className={p.dias <= 1 ? "pronto" : ""}>{p.dias === 0 ? "hoy" : p.dias === 1 ? "mañana" : `en ${p.dias} días`}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tocan.length > 0 && (
            <div className="ct-bloque">
              <h3 className="hist-h"><Ico n="telefono" /> Toca hablar con…</h3>
              <ul className="ct-mini">
                {tocan.map(({ c }) => (
                  <li key={c.id} onClick={() => setDlg(c)}>
                    <Avatar c={c} /><span>{c.nombre}<small> · {c.ultima ? cuando(diasEntre(desdeIso(c.ultima), HOY), HOY) : "sin apuntar"}</small></span>
                    <Acciones c={c} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!cumples.length && !tocan.length && !favoritos.length && <p className="tarea-vacio">Sin cumpleaños cerca ni recordatorios pendientes. Todo al día.</p>}
          <p className="nota-pie"><Link to="/clients/life/contactos" className="t-enlace"><b>Abrir la agenda completa</b></Link></p>
        </>
      )}
      <ContactoDialog abierto={Boolean(dlg)} onClose={() => setDlg(null)} contacto={dlg && dlg !== "nuevo" ? dlg : null} grupos={grupos} />
    </Tarjeta>
  );
};

// ── Full page: search, groups, alphabetical list ─────────────────────────────────────────
export const Contactos = () => {
  const { lista, HOY, dlg, setDlg, fichero, grupos, importa } = useAgenda();
  const [q, setQ] = useState("");
  const [grupo, setGrupo] = useState("");
  const visibles = useMemo(
    () => lista.filter((c) => (!grupo || c.grupo === grupo) && coincideBusqueda(c, q)).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })),
    [lista, q, grupo],
  );
  const conGrupo = grupos.filter((g) => lista.some((c) => c.grupo === g));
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
          <BotonesImportar fichero={fichero} importa={importa} />
          <button className="boton boton-fuerte" onClick={() => setDlg("nuevo")}><Ico n="mas" />Contacto</button>
        </div>
      </Cabecera>
      {lista.length === 0 ? (
        <div className="hab-vacio">
          <Ico n="contactos" />
          <p><b>Tu agenda está vacía.</b> Añade a alguien con «+ Contacto» o importa un archivo .vcf de tu iPhone, Google u Outlook. Los contactos se quedan en tu cuenta, no en el navegador.</p>
        </div>
      ) : (
        <>
          <div className="ct-barra">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono, empresa o notas…" aria-label="Buscar contactos" autoComplete="off" />
            {conGrupo.length > 0 && (
              <div className="hist-meses-sel" style={{ margin: 0 }} role="tablist" aria-label="Grupo">
                <button role="tab" aria-selected={!grupo} onClick={() => setGrupo("")}>Todos</button>
                {conGrupo.map((g) => <button key={g} role="tab" aria-selected={grupo === g} onClick={() => setGrupo(grupo === g ? "" : g)}>{g}</button>)}
              </div>
            )}
          </div>
          {visibles.length === 0 ? (
            <p className="tarea-vacio">Nadie coincide con esa búsqueda.</p>
          ) : (
            Object.keys(letras).sort().map((l) => (
              <section key={l} className="ct-seccion">
                <h3 className="hist-h">{l}</h3>
                <ul className="ct-lista">
                  {letras[l].map((c) => {
                    const p = proximoCumple(c, HOY);
                    const tarde = c.cada && c.ultima && diasEntre(desdeIso(c.ultima), HOY) > c.cada;
                    return (
                      <li key={c.id} onClick={() => setDlg(c)}>
                        <Avatar c={c} />
                        <span className="ct-nombre">
                          <b>{c.favorito ? "★ " : ""}{c.nombre}</b>
                          <small>{[c.empresa, c.grupo].filter(Boolean).join(" · ") || c.telefono || c.email}</small>
                        </span>
                        <span className="ct-meta">
                          {p && p.dias <= 30 && <span className="chip chip-aviso" title={textoCumple(c.cumple)}>🎂 {p.dias === 0 ? "hoy" : p.dias === 1 ? "mañana" : `en ${p.dias} d`}</span>}
                          {c.ultima && <small className={tarde ? "tarde" : ""}>{cuando(diasEntre(desdeIso(c.ultima), HOY), HOY)}</small>}
                        </span>
                        <Acciones c={c} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}
      <ContactoDialog abierto={Boolean(dlg)} onClose={() => setDlg(null)} contacto={dlg && dlg !== "nuevo" ? dlg : null} grupos={grupos} />
    </Tarjeta>
  );
};
