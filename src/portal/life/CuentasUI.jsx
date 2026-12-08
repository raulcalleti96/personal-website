import { useEffect, useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Ico, desdeIso, eur, fechaCorta } from "./util.jsx";
import { PALETA, configBase, escapaRegex, nuevoId } from "./categorias";
import { extraerCuentas, parseCsv } from "./bankParse";
import { compartir, quitarInvitacion, quitarMiembro, textoError } from "./cuentasApi";

// A <dialog> that opens and closes with the `abierto` prop
export const Modal = ({ abierto, onClose, ancho = true, children }) => {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className={`modal ${ancho === "xl" ? "xl" : ancho ? "ancho" : ""}`} onClose={onClose}>
      {abierto && children}
    </dialog>
  );
};

export const Colores = ({ valor, onCambia }) => (
  <div className="hab-colores">
    {PALETA.map((c) => (
      <button type="button" key={c} className={valor === c ? "sel" : ""} style={{ "--c": c }} onClick={() => onCambia(c)} aria-label={c} aria-pressed={valor === c} />
    ))}
    <input type="color" value={/^#[0-9a-f]{6}$/i.test(valor) ? valor : "#2ed39a"} onChange={(e) => onCambia(e.target.value)} aria-label="Otro color" title="Otro color" className="color-libre" />
  </div>
);
const colorCuenta = (c) => (c && c.startsWith("#") ? c : `var(--${c || "coral"})`);
export { colorCuenta };

// ── Accounts: create, rename, recolour, share with another user, delete ────────────────
export const CuentasDialog = ({ abierto, onClose }) => {
  const { cuentasApi, userId, avisar } = useLife();
  const { cuentas, crearCuenta, actualizarCuenta, borrarCuenta, recargar } = cuentasApi;
  const [nueva, setNueva] = useState({ nombre: "", tipo: "personal", color: PALETA[0] });
  const [emails, setEmails] = useState({});
  const [borrando, setBorrando] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const crea = async (ev) => {
    ev.preventDefault();
    if (!nueva.nombre.trim()) return;
    const sinPlan = !(cuentas || []).some((c) => c.config?.plan);
    const config = { ...configBase(), ...(nueva.tipo === "personal" && sinPlan ? { plan: true } : {}) };
    const c = await crearCuenta({ ...nueva, config });
    if (c) {
      setNueva({ nombre: "", tipo: "personal", color: PALETA[0] });
      avisar("Cuenta creada");
    }
  };
  const comparte = async (c) => {
    const email = (emails[c.id] || "").trim();
    if (!email) return;
    setOcupado(true);
    const { data, error } = await compartir(c.id, email);
    setOcupado(false);
    if (error || data?.error) return avisar(await textoError(error || { context: { json: async () => data } }));
    setEmails((e) => ({ ...e, [c.id]: "" }));
    await recargar();
    avisar(data?.pendiente ? `Invitación enviada a ${data.email}: la verá cuando entre en Empire con ese correo` : `Compartida con ${data?.email || email}`);
  };
  const quita = async (c, m) => {
    const { error } = await quitarMiembro(c.id, m.user_id);
    if (error) return avisar(await textoError(error));
    await recargar();
  };
  const quitaInv = async (c, email) => {
    const { error } = await quitarInvitacion(c.id, email);
    if (error) return avisar(await textoError(error));
    await recargar();
  };
  const borra = async (c) => {
    if (borrando !== c.id) return setBorrando(c.id);
    await borrarCuenta(c.id);
    setBorrando(null);
  };

  return (
    <Modal abierto={abierto} onClose={onClose}>
      <h3>Tus cuentas</h3>
      <p className="cal-ayuda">Cada cuenta tiene sus propios movimientos. Puedes compartir una con otra persona (por ejemplo la cuenta conjunta): verá lo mismo que tú y podrá apuntar gastos e ingresos.</p>
      {(cuentas || []).map((c) => {
        const soyOwner = c.owner_id === userId;
        return (
          <div key={c.id} className="cuenta-fila">
            <div className="cuenta-cab">
              <span className="cuenta-punto" style={{ background: colorCuenta(c.color) }} />
              <input defaultValue={c.nombre} disabled={!soyOwner} onBlur={(e) => e.target.value.trim() && e.target.value !== c.nombre && actualizarCuenta(c.id, { nombre: e.target.value.trim() })} aria-label="Nombre de la cuenta" />
              <select value={c.tipo} disabled={!soyOwner} onChange={(e) => actualizarCuenta(c.id, { tipo: e.target.value })} aria-label="Tipo de cuenta">
                <option value="personal">Personal</option>
                <option value="conjunta">Conjunta</option>
                <option value="otra">Otra</option>
              </select>
            </div>
            {soyOwner && <Colores valor={c.color} onCambia={(col) => actualizarCuenta(c.id, { color: col })} />}
            <div className="cuenta-miembros">
              {(c.miembros || []).map((m) => (
                <span key={m.user_id} className="chip">
                  {m.user_id === userId ? "Tú" : m.email || "Otra persona"}{m.rol === "owner" ? " · creó la cuenta" : ""}
                  {soyOwner && m.rol !== "owner" && <button className="chip-x" onClick={() => quita(c, m)} aria-label={`Dejar de compartir con ${m.email}`}>×</button>}
                </span>
              ))}
              {(c.invitaciones || []).map((email) => (
                <span key={email} className="chip chip-aviso">
                  {email} · pendiente
                  {soyOwner && <button className="chip-x" onClick={() => quitaInv(c, email)} aria-label={`Cancelar la invitación a ${email}`}>×</button>}
                </span>
              ))}
            </div>
            {soyOwner ? (
              <>
                <div className="cuenta-compartir">
                  <input type="email" placeholder="Correo de la otra persona (el de su cuenta de Google)" value={emails[c.id] || ""} onChange={(e) => setEmails((x) => ({ ...x, [c.id]: e.target.value }))} autoComplete="off" />
                  <button type="button" className="boton boton-suave" disabled={ocupado || !(emails[c.id] || "").trim()} onClick={() => comparte(c)}>Compartir</button>
                </div>
                <button type="button" className="enlace" style={borrando === c.id ? { color: "var(--rojo)" } : undefined} onClick={() => borra(c)}>
                  {borrando === c.id ? "¿Seguro? Se borran la cuenta y todos sus movimientos" : "Borrar esta cuenta"}
                </button>
              </>
            ) : (
              <p className="nota-pie" style={{ margin: 0 }}>Cuenta compartida contigo: puedes ver y apuntar movimientos.</p>
            )}
          </div>
        );
      })}
      <form className="cuenta-nueva" onSubmit={crea}>
        <h4>Añadir una cuenta</h4>
        <div className="cuenta-cab">
          <span className="cuenta-punto" style={{ background: colorCuenta(nueva.color) }} />
          <input value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} placeholder="Casa en Caja Rural, Revolut conjunta…" maxLength={40} autoComplete="off" />
          <select value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })} aria-label="Tipo de cuenta">
            <option value="personal">Personal</option>
            <option value="conjunta">Conjunta</option>
            <option value="otra">Otra</option>
          </select>
        </div>
        <Colores valor={nueva.color} onCambia={(c) => setNueva({ ...nueva, color: c })} />
        <div className="modal-botones"><button type="submit" className="boton boton-fuerte" disabled={!nueva.nombre.trim()}><Ico n="mas" />Crear cuenta</button></div>
      </form>
      <div className="modal-botones"><button type="button" className="boton boton-suave" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
};

// ── Categories of one account: names, colours and the rules that file movements automatically ──
export const CategoriasDialog = ({ abierto, onClose, cuenta }) => {
  const { cuentasApi } = useLife();
  const cfg = cuenta?.config || {};
  const cats = cfg.categorias || [];
  const reglas = cfg.reglasCat || [];
  const [nuevaCat, setNuevaCat] = useState({ nombre: "", color: PALETA[0] });
  const [regla, setRegla] = useState({ texto: "", cat: "" });
  const guarda = (patch) => cuentasApi.actualizarCuenta(cuenta.id, { config: { ...cfg, ...patch } });

  if (!cuenta) return <Modal abierto={false} onClose={onClose} />;
  return (
    <Modal abierto={abierto} onClose={onClose}>
      <h3>Categorías · {cuenta.nombre}</h3>
      <p className="cal-ayuda">Cada movimiento se archiva en una categoría con su color. Aquí las creas y cambias; las <b>reglas</b> archivan solas los movimientos cuyo concepto contiene unas palabras.</p>
      <ul className="cat-lista">
        {cats.map((c) => (
          <li key={c.id}>
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#2ed39a"} onChange={(e) => guarda({ categorias: cats.map((x) => (x.id === c.id ? { ...x, color: e.target.value } : x)) })} aria-label={`Color de ${c.nombre}`} className="color-libre" />
            <input defaultValue={c.nombre} onBlur={(e) => e.target.value.trim() && e.target.value !== c.nombre && guarda({ categorias: cats.map((x) => (x.id === c.id ? { ...x, nombre: e.target.value.trim() } : x)) })} aria-label="Nombre de la categoría" />
            <button type="button" className="tarea-borrar" style={{ opacity: 1 }} onClick={() => guarda({ categorias: cats.filter((x) => x.id !== c.id), reglasCat: reglas.filter((r) => r.cat !== c.id) })} aria-label={`Borrar ${c.nombre}`}>×</button>
          </li>
        ))}
      </ul>
      <form className="cat-nueva" onSubmit={(e) => { e.preventDefault(); if (!nuevaCat.nombre.trim()) return; guarda({ categorias: [...cats, { id: nuevoId(), nombre: nuevaCat.nombre.trim(), color: nuevaCat.color }] }); setNuevaCat({ nombre: "", color: PALETA[(cats.length + 1) % PALETA.length] }); }}>
        <input type="color" value={nuevaCat.color} onChange={(e) => setNuevaCat({ ...nuevaCat, color: e.target.value })} className="color-libre" aria-label="Color" />
        <input value={nuevaCat.nombre} onChange={(e) => setNuevaCat({ ...nuevaCat, nombre: e.target.value })} placeholder="Nueva categoría" maxLength={30} autoComplete="off" />
        <button type="submit" className="boton boton-suave" disabled={!nuevaCat.nombre.trim()}><Ico n="mas" />Añadir</button>
      </form>

      <h4 style={{ marginTop: 18 }}>Reglas automáticas</h4>
      <ul className="cat-reglas">
        {reglas.map((r, i) => {
          const c = cats.find((x) => x.id === r.cat);
          return (
            <li key={i}>
              <code title={r.texto}>{r.texto.length > 46 ? r.texto.slice(0, 46) + "…" : r.texto}</code>
              <span>→ <i className="cuenta-punto" style={{ background: c?.color || "#888" }} /> {c?.nombre || "(borrada)"}</span>
              <button type="button" className="tarea-borrar" style={{ opacity: 1 }} onClick={() => guarda({ reglasCat: reglas.filter((_, k) => k !== i) })} aria-label="Quitar regla">×</button>
            </li>
          );
        })}
      </ul>
      <form className="cat-nueva" onSubmit={(e) => { e.preventDefault(); if (!regla.texto.trim() || !regla.cat) return; guarda({ reglasCat: [{ texto: regla.texto.trim(), cat: regla.cat }, ...reglas] }); setRegla({ texto: "", cat: regla.cat }); }}>
        <input value={regla.texto} onChange={(e) => setRegla({ ...regla, texto: e.target.value })} placeholder="Palabras del concepto (varias con |)" autoComplete="off" />
        <select value={regla.cat} onChange={(e) => setRegla({ ...regla, cat: e.target.value })} aria-label="Categoría de la regla">
          <option value="">Categoría…</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button type="submit" className="boton boton-suave" disabled={!regla.texto.trim() || !regla.cat}>Añadir regla</button>
      </form>
      <div className="modal-botones"><button type="button" className="boton boton-fuerte" onClick={onClose}>Listo</button></div>
    </Modal>
  );
};

// ── One movement: change its category (and file all the similar ones), add a new one, delete ──
export const MovDialog = ({ abierto, onClose, mov, cuentaIdNueva }) => {
  const { cuentasApi, HOY, avisar } = useLife();
  const { cuentas, editarMovimiento, anadirMovimiento, quitarMovimiento, actualizarCuenta } = cuentasApi;
  const nuevo = !mov;
  const cuentaId = mov?.cuentaId || cuentaIdNueva;
  const cuenta = (cuentas || []).find((c) => c.id === cuentaId);
  const cats = cuenta?.config?.categorias || [];
  const [cat, setCat] = useState("");
  const [todos, setTodos] = useState(false);
  const [f, setF] = useState({ tipo: "gasto", fecha: "", concepto: "", importe: "", cuenta: cuentaIdNueva || "" });

  useEffect(() => {
    if (!abierto) return;
    setCat(mov?.explicita ? mov.categoria : "");
    setTodos(false);
    setF({ tipo: "gasto", fecha: HOY.toISOString().slice(0, 10), concepto: "", importe: "", cuenta: cuentaIdNueva || "" });
  }, [abierto, mov, cuentaIdNueva, HOY]);

  const guarda = async (ev) => {
    ev.preventDefault();
    if (nuevo) {
      const v = parseFloat(String(f.importe).replace(/\./g, "").replace(",", "."));
      if (!(v > 0) || !f.concepto.trim() || !f.cuenta) return avisar("Pon el concepto, el importe y la cuenta");
      const destino = (cuentas || []).find((c) => c.id === f.cuenta);
      const catId = cat && (destino?.config?.categorias || []).some((c) => c.id === cat) ? cat : null;
      await anadirMovimiento(f.cuenta, { fecha: f.fecha, concepto: f.concepto.trim(), importe: f.tipo === "ingreso" ? v : -v, categoria: catId });
      avisar("Movimiento apuntado");
    } else {
      await editarMovimiento(cuentaId, mov.id, { categoria: cat || null });
      if (todos && cat) {
        const texto = escapaRegex(mov.concepto.replace(/\s+/g, " ").trim().slice(0, 28));
        const cfg = cuenta.config || {};
        await actualizarCuenta(cuenta.id, { config: { ...cfg, reglasCat: [{ texto, cat }, ...(cfg.reglasCat || [])] } });
        avisar("Regla creada: los movimientos como este irán a esa categoría");
      }
    }
    onClose();
  };
  const borra = async () => {
    await quitarMovimiento(cuentaId, mov.id);
    onClose();
  };

  return (
    <Modal abierto={abierto} onClose={onClose} ancho={false}>
      <form method="dialog" onSubmit={guarda}>
        <h3>{nuevo ? "Nuevo movimiento" : "Movimiento"}</h3>
        {nuevo ? (
          <>
            <div className="segmento" role="tablist" style={{ marginBottom: 14 }}>
              <button type="button" role="tab" aria-selected={f.tipo === "gasto"} onClick={() => setF({ ...f, tipo: "gasto" })}>Gasto</button>
              <button type="button" role="tab" aria-selected={f.tipo === "ingreso"} onClick={() => setF({ ...f, tipo: "ingreso" })}>Ingreso</button>
            </div>
            <label>Cuenta
              <select value={f.cuenta} onChange={(e) => { setF({ ...f, cuenta: e.target.value }); setCat(""); }} required>
                <option value="">Elige una cuenta…</option>
                {(cuentas || []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
            <label>Concepto<input value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} required autoComplete="off" /></label>
            <label>Importe (€)<input value={f.importe} onChange={(e) => setF({ ...f, importe: e.target.value })} required inputMode="decimal" placeholder="24,90" autoComplete="off" /></label>
            <label>Fecha<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} required /></label>
          </>
        ) : (
          <div className="mov-resumen">
            <b>{mov.concepto}</b>
            <span>{fechaCorta(desdeIso(mov.fecha))} · {mov.cuentaNombre} · <em style={{ color: mov.ingreso ? "var(--verde)" : undefined }}>{mov.ingreso ? "+" : "−"}{eur(mov.importe, true)}</em></span>
          </div>
        )}
        <label>Categoría
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">{nuevo ? "Sin categoría" : mov.catNombre && !mov.explicita ? `Automática: ${mov.catNombre}` : "Sin categoría"}</option>
            {(nuevo ? (cuentas || []).find((c) => c.id === f.cuenta)?.config?.categorias || [] : cats).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        {!nuevo && cat && (
          <label className="mov-todos"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Archivar también los demás movimientos como «{mov.concepto.slice(0, 28)}»</label>
        )}
        <div className="modal-botones">
          {!nuevo && <button type="button" className="boton boton-suave" onClick={borra} style={{ color: "var(--rojo)" }}>Borrar</button>}
          <button type="button" className="boton boton-suave" onClick={onClose}>Cancelar</button>
          <button type="submit" className="boton boton-fuerte">Guardar</button>
        </div>
      </form>
    </Modal>
  );
};

// ── Import a Revolut statement (CSV): pick which of its accounts go to which of yours ──
export const ImportarDialog = ({ abierto, onClose }) => {
  const { cuentasApi, avisar } = useLife();
  const { cuentas, crearCuenta, importar } = cuentasApi;
  const [secciones, setSecciones] = useState(null); // [{titulo, movs, destino, incluir}]
  const [ocupado, setOcupado] = useState(false);
  const fichero = useRef(null);

  useEffect(() => {
    if (!abierto) setSecciones(null);
  }, [abierto]);

  const lee = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    const lista = extraerCuentas(parseCsv(await f.text()));
    if (!lista?.length) return avisar("No reconozco ese archivo: sube el extracto anual de Revolut en CSV");
    const parecido = (t) => (cuentas || []).find((c) => c.nombre.toLowerCase() === t.toLowerCase() || t.toLowerCase().includes(c.nombre.toLowerCase()) || c.nombre.toLowerCase().includes(t.replace(/\s*\(EUR\)/, "").toLowerCase()));
    setSecciones(
      lista.map((s) => {
        const solo = s.movs.every((m) => /pocket/i.test(m.d));
        return { ...s, destino: parecido(s.titulo)?.id || "nueva", incluir: !solo };
      }),
    );
  };
  const importa = async () => {
    setOcupado(true);
    let total = 0;
    for (const s of secciones.filter((x) => x.incluir)) {
      let id = s.destino;
      if (id === "nueva") {
        const nombre = s.titulo.replace(/\s*\(EUR\)\s*$/, "");
        const sinPlan = !(cuentas || []).some((c) => c.config?.plan);
        const tipo = /conjunta/i.test(nombre) ? "conjunta" : "personal";
        const c = await crearCuenta({ nombre: `Revolut · ${nombre}`, tipo, color: PALETA[(cuentas || []).length % PALETA.length], config: { ...configBase(), ...(tipo === "personal" && sinPlan ? { plan: true } : {}) } });
        if (!c) continue;
        id = c.id;
      }
      total += (await importar(id, s.movs)) || 0;
    }
    setOcupado(false);
    avisar(total ? `Extracto importado: ${total} movimientos nuevos` : "Ese extracto ya estaba importado");
    onClose();
  };

  return (
    <Modal abierto={abierto} onClose={onClose}>
      <h3>Importar extracto</h3>
      <input ref={fichero} type="file" accept=".csv,text/csv" hidden onChange={lee} />
      {!secciones ? (
        <>
          <p className="cal-ayuda">Sube el <b>extracto anual de Revolut en CSV</b>. Se leen todas sus cuentas en euros y tú eliges a cuál de las tuyas va cada una. Lo que ya estaba importado no se duplica. ¿Otro banco, como Caja Rural? Pásame un extracto de ejemplo y añado su formato; mientras tanto puedes apuntar sus movimientos a mano.</p>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={onClose}>Cancelar</button>
            <button type="button" className="boton boton-fuerte" onClick={() => fichero.current?.click()}>Elegir archivo</button>
          </div>
        </>
      ) : (
        <>
          <ul className="imp-lista">
            {secciones.map((s, i) => (
              <li key={s.titulo}>
                <label className="imp-check"><input type="checkbox" checked={s.incluir} onChange={(e) => setSecciones((l) => l.map((x, k) => (k === i ? { ...x, incluir: e.target.checked } : x)))} /> <b>{s.titulo}</b> <small>{s.movs.length} mov.</small></label>
                <select value={s.destino} onChange={(e) => setSecciones((l) => l.map((x, k) => (k === i ? { ...x, destino: e.target.value } : x)))} aria-label="Cuenta de destino">
                  <option value="nueva">Crear cuenta nueva</option>
                  {(cuentas || []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </li>
            ))}
          </ul>
          <p className="nota-pie">Los «pockets» solo traen traspasos entre tus propios bolsillos, así que vienen sin marcar.</p>
          <div className="modal-botones">
            <button type="button" className="boton boton-suave" onClick={onClose}>Cancelar</button>
            <button type="button" className="boton boton-fuerte" disabled={ocupado || !secciones.some((s) => s.incluir)} onClick={importa}>{ocupado ? "Importando…" : "Importar"}</button>
          </div>
        </>
      )}
    </Modal>
  );
};
