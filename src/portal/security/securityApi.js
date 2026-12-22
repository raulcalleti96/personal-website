import { supabase } from "../../supabaseClient";

export const informe = (siteId) => supabase.functions.invoke("life-security", { body: { informe: siteId } });
export const actividad = (sitio) => supabase.rpc("security_actividad", { p_sitio: sitio });

export const esAdmin = async () => {
  const { data, error } = await supabase.rpc("es_security_admin");
  return !error && data === true;
};

export const listarSitios = () =>
  supabase.from("security_sites").select("id, dominio, cliente, dominio_caduca, ultimo, revisado").order("cliente").order("dominio");

export const anadirSitio = (s) => supabase.from("security_sites").insert(s).select("id").single();
export const actualizarSitio = (id, patch) => supabase.from("security_sites").update(patch).eq("id", id);
export const borrarSitio = (id) => supabase.from("security_sites").delete().eq("id", id);

export const revisar = (siteId) => supabase.functions.invoke("life-security", { body: siteId ? { siteId } : {} });

// "https://www.Ejemplo.es/ruta" → "ejemplo.es"
export const limpiaDominio = (texto) =>
  texto.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#:]/)[0];
