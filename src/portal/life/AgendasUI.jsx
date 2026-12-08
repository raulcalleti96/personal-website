import { useState } from "react";
import { useLife } from "./LifeContext";
import { Ico } from "./util.jsx";
import { PALETA } from "./categorias";
import { Colores, Modal, colorCuenta } from "./CuentasUI";
import { compartirAgenda, quitarInvitacionAgenda, quitarMiembroAgenda } from "./agendasApi";
import { textoError } from "./cuentasApi";

// ── Address books: create, rename, recolour, share with another person, delete ───────────
export const AgendasDialog = ({ abierto, onClose }) => {
  const { agendasApi, userId, avisar } = useLife();
  const { agendas, crearAgenda, actualizarAgenda, borrarAgenda, recargar } = agendasApi;
  const [nueva, setNueva] = useState({ nombre: "", color: PALETA[0] });
  const [emails, setEmails] = useState({});
  const [borrando, setBorrando] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const crea = async (ev) => {
    ev.preventDefault();
    if (!nueva.nombre.trim()) return;
    const a = await crearAgenda(nueva);
    if (a) {
      setNueva({ nombre: "", color: PALETA[((agendas || []).length + 1) % PALETA.length] });
      avisar("Agenda creada");
    }
  };
  const comparte = async (a) => {
    const email = (emails[a.id] || "").trim();
    if (!email) return;
    setOcupado(true);
    const { data, error } = await compartirAgenda(a.id, email);
    setOcupado(false);
    if (error || data?.error) return avisar(await textoError(error || { context: { json: async () => data } }));
    setEmails((e) => ({ ...e, [a.id]: "" }));
    await recargar();
    avisar(data?.pendiente ? `Invitación enviada a ${data.email}: la verá cuando entre en Empire con ese correo` : `Agenda compartida con ${data?.email || email}`);
  };
  const quita = async (a, m) => {
    const { error } = await quitarMiembroAgenda(a.id, m.user_id);
    if (error) return avisar(await textoError(error));
    await recargar();
  };
  const quitaInv = async (a, email) => {
    const { error } = await quitarInvitacionAgenda(a.id, email);
    if (error) return avisar(await textoError(error));
    await recargar();
  };
  const borra = async (a) => {
    if (borrando !== a.id) return setBorrando(a.id);
    await borrarAgenda(a.id);
    setBorrando(null);
  };

  return (
    <Modal abierto={abierto} onClose={onClose}>
      <h3>Tus agendas</h3>
      <p className="cal-ayuda">Cada agenda tiene sus contactos. Si compartes una con otra persona (por ejemplo con tu pareja), las dos veis los mismos contactos y las dos podéis añadir, editar y borrar.</p>
      {(agendas || []).map((a) => {
        const soyOwner = a.owner_id === userId;
        return (
          <div key={a.id} className="cuenta-fila">
            <div className="cuenta-cab" style={{ gridTemplateColumns: "14px minmax(0, 1fr)" }}>
              <span className="cuenta-punto" style={{ background: colorCuenta(a.color) }} />
              <input defaultValue={a.nombre} disabled={!soyOwner} onBlur={(e) => e.target.value.trim() && e.target.value !== a.nombre && actualizarAgenda(a.id, { nombre: e.target.value.trim() })} aria-label="Nombre de la agenda" />
            </div>
            {soyOwner && <Colores valor={a.color} onCambia={(col) => actualizarAgenda(a.id, { color: col })} />}
            <div className="cuenta-miembros">
              {(a.miembros || []).map((m) => (
                <span key={m.user_id} className="chip">
                  {m.user_id === userId ? "Tú" : m.email || "Otra persona"}{m.rol === "owner" ? " · creó la agenda" : ""}
                  {soyOwner && m.rol !== "owner" && <button className="chip-x" onClick={() => quita(a, m)} aria-label={`Dejar de compartir con ${m.email}`}>×</button>}
                </span>
              ))}
              {(a.invitaciones || []).map((email) => (
                <span key={email} className="chip chip-aviso">
                  {email} · pendiente
                  {soyOwner && <button className="chip-x" onClick={() => quitaInv(a, email)} aria-label={`Cancelar la invitación a ${email}`}>×</button>}
                </span>
              ))}
            </div>
            {soyOwner ? (
              <>
                <div className="cuenta-compartir">
                  <input type="email" placeholder="Correo de la otra persona (el de su cuenta de Google)" value={emails[a.id] || ""} onChange={(e) => setEmails((x) => ({ ...x, [a.id]: e.target.value }))} autoComplete="off" />
                  <button type="button" className="boton boton-suave" disabled={ocupado || !(emails[a.id] || "").trim()} onClick={() => comparte(a)}>Compartir</button>
                </div>
                <button type="button" className="enlace" style={borrando === a.id ? { color: "var(--rojo)" } : undefined} onClick={() => borra(a)}>
                  {borrando === a.id ? "¿Seguro? Se borran la agenda y todos sus contactos" : "Borrar esta agenda"}
                </button>
              </>
            ) : (
              <p className="nota-pie" style={{ margin: 0 }}>Agenda compartida contigo: puedes ver, añadir, editar y borrar contactos.</p>
            )}
          </div>
        );
      })}
      <form className="cuenta-nueva" onSubmit={crea}>
        <h4>Añadir una agenda</h4>
        <div className="cuenta-cab" style={{ gridTemplateColumns: "14px minmax(0, 1fr)" }}>
          <span className="cuenta-punto" style={{ background: colorCuenta(nueva.color) }} />
          <input value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} placeholder="Familia, Amigos, Trabajo…" maxLength={40} autoComplete="off" />
        </div>
        <Colores valor={nueva.color} onCambia={(c) => setNueva({ ...nueva, color: c })} />
        <div className="modal-botones"><button type="submit" className="boton boton-fuerte" disabled={!nueva.nombre.trim()}><Ico n="mas" />Crear agenda</button></div>
      </form>
      <div className="modal-botones"><button type="button" className="boton boton-suave" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
};
