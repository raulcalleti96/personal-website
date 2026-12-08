// Address suggestions while typing, from OpenStreetMap's Nominatim.
// What is sent: only the text of the address being typed (never names, phones or anything else).
// Nominatim's public service asks for at most one request per second, so the caller waits for a pause
// in the typing, cancels the previous search, and results are cached.

const URL_BASE = "https://nominatim.openstreetmap.org/search";
const cache = new Map();
let ultima = 0;

// A Nominatim result → our address fields
export const aDireccion = (r, escrito = "") => {
  const a = r.address || {};
  const calleBase = a.road || a.pedestrian || a.footway || a.path || a.square || a.neighbourhood || "";
  // the house number the user typed, when the service does not know it ("calle mayor 1 zamora" -> 1)
  const numero = a.house_number || (escrito.match(/(?:^|[\s,])(\d{1,3}[A-Za-z]?)(?=$|[\s,])/) || [])[1] || "";
  return {
    calle: [calleBase, numero].filter(Boolean).join(" ").trim() || r.name || "",
    cp: a.postcode || "",
    ciudad: a.city || a.town || a.village || a.municipality || a.hamlet || a.suburb || "",
    provincia: a.county || a.province || a.state_district || a.state || "",
    pais: a.country || "",
  };
};

export const buscarDirecciones = async (texto, signal) => {
  const q = texto.trim();
  if (q.length < 5) return [];
  if (cache.has(q)) return cache.get(q);
  // never faster than one request per second
  const espera = ultima + 1000 - Date.now();
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  if (signal?.aborted) return [];
  ultima = Date.now();
  const url = `${URL_BASE}?format=jsonv2&addressdetails=1&limit=6&accept-language=es&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("busqueda");
  const datos = await res.json();
  const lista = datos
    .map((r) => ({ id: r.place_id, etiqueta: r.display_name, ...aDireccion(r, q) }))
    .filter((d) => d.calle || d.ciudad);
  cache.set(q, lista);
  return lista;
};
