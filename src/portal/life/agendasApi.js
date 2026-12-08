import { supabase } from "../../supabaseClient";

// Thin layer over life_agendas / life_agenda_members / life_agenda_invites / life_contactos.
// Every call resolves to { data, error } and never throws.
const seguro = async (fn) => {
  try {
    return await fn();
  } catch (e) {
    return { data: null, error: e };
  }
};

const COLS = "id, owner_id, nombre, color, created_at";
// Pending invitations are read too, but if their table is not there yet the agendas still load
export const listarAgendas = () =>
  seguro(async () => {
    let { data, error } = await supabase.from("life_agendas").select(`${COLS}, life_agenda_members(user_id, rol, email), life_agenda_invites(email)`).order("created_at");
    if (error) ({ data, error } = await supabase.from("life_agendas").select(`${COLS}, life_agenda_members(user_id, rol, email)`).order("created_at"));
    return {
      data: (data || []).map(({ life_agenda_members, life_agenda_invites, ...a }) => ({ ...a, miembros: life_agenda_members || [], invitaciones: (life_agenda_invites || []).map((i) => i.email) })),
      error,
    };
  });

export const crearAgenda = (a) =>
  seguro(async () => {
    const { data, error } = await supabase.from("life_agendas").insert(a).select(COLS).single();
    return { data: data ? { ...data, miembros: [], invitaciones: [] } : null, error };
  });
export const actualizarAgenda = (id, patch) => seguro(() => supabase.from("life_agendas").update(patch).eq("id", id));
export const borrarAgenda = (id) => seguro(() => supabase.from("life_agendas").delete().eq("id", id));

const CONTACTO = "id, agenda_id, nombre, movil, direcciones, created_at";
// Pages of 1000 (the server's limit) until everything is read
export const listarContactos = (agendaId) =>
  seguro(async () => {
    const todo = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await supabase.from("life_contactos").select(CONTACTO).eq("agenda_id", agendaId).order("nombre").range(desde, desde + 999);
      if (error) return { data: null, error };
      todo.push(...data);
      if (data.length < 1000) break;
    }
    return { data: todo, error: null };
  });

export const insertarContactos = (filas) =>
  seguro(async () => {
    const nuevos = [];
    for (let i = 0; i < filas.length; i += 400) {
      const { data, error } = await supabase.from("life_contactos").insert(filas.slice(i, i + 400)).select(CONTACTO);
      if (error) return { data: null, error };
      nuevos.push(...(data || []));
    }
    return { data: nuevos, error: null };
  });
export const actualizarContacto = (id, patch) => seguro(() => supabase.from("life_contactos").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
export const borrarContacto = (id) => seguro(() => supabase.from("life_contactos").delete().eq("id", id));

export const reclamar = () => seguro(() => supabase.rpc("life_reclamar_invitaciones"));

const compartirApi = (cuerpo) =>
  seguro(async () => {
    const { data, error } = await supabase.functions.invoke("life-share", { body: { recurso: "agenda", ...cuerpo } });
    return { data, error };
  });
export const compartirAgenda = (agendaId, email) => compartirApi({ accion: "anadir", accountId: agendaId, email });
export const quitarMiembroAgenda = (agendaId, userId) => compartirApi({ accion: "quitar", accountId: agendaId, userId });
export const quitarInvitacionAgenda = (agendaId, email) => compartirApi({ accion: "quitarInvitacion", accountId: agendaId, email });
