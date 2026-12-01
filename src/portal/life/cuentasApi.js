import { supabase } from "../../supabaseClient";

// Thin layer over the life_accounts / life_account_members / life_movements tables.
// Every call resolves to { data, error } and never throws.
const seguro = async (fn) => {
  try {
    return await fn();
  } catch (e) {
    return { data: null, error: e };
  }
};

const COLS = "id, owner_id, nombre, color, tipo, config, created_at";
// Pending invitations are read too, but if their table is not there yet the accounts still load
export const listarCuentas = () =>
  seguro(async () => {
    let { data, error } = await supabase.from("life_accounts").select(`${COLS}, life_account_members(user_id, rol, email), life_invites(email)`).order("created_at");
    if (error) ({ data, error } = await supabase.from("life_accounts").select(`${COLS}, life_account_members(user_id, rol, email)`).order("created_at"));
    return {
      data: (data || []).map(({ life_account_members, life_invites, ...c }) => ({ ...c, miembros: life_account_members || [], invitaciones: (life_invites || []).map((i) => i.email) })),
      error,
    };
  });

// Turns the pending invitations for my verified e-mail into memberships (no-op if nothing is pending)
export const reclamarInvitaciones = () => seguro(() => supabase.rpc("life_reclamar_invitaciones"));

export const crearCuenta = (c) =>
  seguro(async () => {
    const { data, error } = await supabase.from("life_accounts").insert(c).select("id, owner_id, nombre, color, tipo, config, created_at").single();
    return { data: data ? { ...data, miembros: [] } : null, error };
  });

export const actualizarCuenta = (id, patch) =>
  seguro(() => supabase.from("life_accounts").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));

export const borrarCuenta = (id) => seguro(() => supabase.from("life_accounts").delete().eq("id", id));

// Pages of 1000 (the server's limit) until everything is read
export const listarMovimientos = (accountId) =>
  seguro(async () => {
    const todo = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await supabase
        .from("life_movements")
        .select("id, account_id, fecha, concepto, importe, saldo, banco_cat, categoria, manual")
        .eq("account_id", accountId)
        .order("fecha")
        .order("created_at")
        .range(desde, desde + 999);
      if (error) return { data: null, error };
      todo.push(...data);
      if (data.length < 1000) break;
    }
    return { data: todo, error: null };
  });

export const insertarMovimientos = (filas) =>
  seguro(async () => {
    let anadidos = 0;
    for (let i = 0; i < filas.length; i += 400) {
      const trozo = filas.slice(i, i + 400);
      const { data, error } = await supabase.from("life_movements").upsert(trozo, { onConflict: "account_id,clave", ignoreDuplicates: true }).select("id");
      if (error) return { data: null, error };
      anadidos += data?.length || 0;
    }
    return { data: anadidos, error: null };
  });

export const actualizarMovimiento = (id, patch) => seguro(() => supabase.from("life_movements").update(patch).eq("id", id));
export const borrarMovimiento = (id) => seguro(() => supabase.from("life_movements").delete().eq("id", id));

export const compartir = (accountId, email) =>
  seguro(async () => {
    const { data, error } = await supabase.functions.invoke("life-share", { body: { accion: "anadir", accountId, email } });
    return { data, error };
  });
export const quitarInvitacion = (accountId, email) =>
  seguro(async () => {
    const { data, error } = await supabase.functions.invoke("life-share", { body: { accion: "quitarInvitacion", accountId, email } });
    return { data, error };
  });
export const quitarMiembro = (accountId, userId) =>
  seguro(async () => {
    const { data, error } = await supabase.functions.invoke("life-share", { body: { accion: "quitar", accountId, userId } });
    return { data, error };
  });

// Message of a function error (the body of the failed response, if the function sent one)
export const textoError = async (error) => {
  try {
    const r = error?.context;
    if (r && typeof r.json === "function") return (await r.json())?.error || error.message;
  } catch {
    /* keep the generic message */
  }
  return error?.message || "Error";
};
