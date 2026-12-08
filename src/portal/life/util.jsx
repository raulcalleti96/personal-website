// Helpers for Empire_Life: Spanish formats, dates and the icon set (24x24 strokes).
import { createContext, useContext } from "react";
import { Link } from "react-router-dom";

const nf0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const nf2 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });

export const eur = (n, dec = false) => (dec ? nf2.format(n) : nf0.format(Math.round(n))) + " €";
export const num = (n) => nf0.format(n);

export const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const DIAS_C = ["D", "L", "M", "X", "J", "V", "S"];
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const iso = (d) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const desdeIso = (s) => {
  const [a, m, d] = s.slice(0, 10).split("-").map(Number);
  const f = new Date(a, m - 1, d);
  if (s.length > 10) {
    const [hh, mm] = s.slice(11, 16).split(":").map(Number);
    f.setHours(hh, mm);
  }
  return f;
};
export const masDias = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const diasEntre = (a, b) => Math.round((desdeIso(iso(b)) - desdeIso(iso(a))) / 864e5);
export const hm = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
export const fechaCorta = (d) => d.getDate() + " " + MESES_C[d.getMonth()];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const duracion = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
};
export const colorVar = (c) => (c && c.startsWith("#") ? c : `var(--${c || "acento"})`);
export const semanaIso = (d) => {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - n);
  const a = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  return Math.ceil(((x - a) / 864e5 + 1) / 7);
};

// "hoy", "mañana", "el lunes", "en 12 días", "hace 3 días"
export const cuando = (n, hoy) =>
  n === 0 ? "hoy"
  : n === 1 ? "mañana"
  : n === -1 ? "ayer"
  : n > 1 && n < 7 ? "el " + DIAS[masDias(hoy, n).getDay()]
  : n > 0 ? "en " + n + " días"
  : "hace " + -n + " días";

const I = {
  hoy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  calendario: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  vence: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>',
  dinero: '<rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10h19M16.5 14.5h2"/>',
  suscripciones: '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18.5" cy="17" r="2.5"/>',
  habitos: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.6 2.5L16 9.5"/>',
  salud: '<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.3 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
  objetivos: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  gente: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  ahorro: '<path d="M5 11a7 6 0 0 1 13.5-1.5H20v4h-1.7A7 6 0 0 1 15 17v2.5h-3V18h-2v1.5H7V17A6 6 0 0 1 5 11Z"/><path d="M15 10h.01"/>',
  datos: '<path d="M4 19V5M4 19h16"/><path d="m7.5 14.5 3.5-4 3 2.5 5-6"/>',
  nota: '<path d="M15.5 4.5 19.5 8.5 9 19H5v-4L15.5 4.5Z"/>',
  sol: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  nube: '<path d="M7 18.5h10a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 6 9.8a4.4 4.4 0 0 0 1 8.7Z"/>',
  solnube: '<path d="M8.5 4.2v1.3M3.7 9H2.4M4.8 5.3l.9.9M12.3 6.2l.9-.9"/><path d="M5.6 11.7A3.6 3.6 0 0 1 11.5 8"/><path d="M9 19.5h8.5a3.8 3.8 0 0 0 .3-7.6 5 5 0 0 0-9.6 1.2A3.2 3.2 0 0 0 9 19.5Z"/>',
  lluvia: '<path d="M7 15.5h10a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 6 6.8a4.4 4.4 0 0 0 1 8.7Z"/><path d="m8 18-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5"/>',
  nieve: '<path d="M7 15.5h10a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 6 6.8a4.4 4.4 0 0 0 1 8.7Z"/><path d="M8 19h.01M12 20.5h.01M16 19h.01"/>',
  tormenta: '<path d="M7 15.5h10a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 6 6.8a4.4 4.4 0 0 0 1 8.7Z"/><path d="m12.5 15-2 3.5h3l-2 3.5"/>',
  niebla: '<path d="M4 9h16M3 13h18M5 17h14"/>',
  paraguas: '<path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9Z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  aviso: '<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4M12 17h.01"/>',
  regalo: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10.5 3.5 8 4.5 9 8 12 8Zm0 0s1.5-4.5 4-3.5S15 8 12 8Z"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  llama: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.4 3.6-7.8.4 1.6 1.2 2.6 2.4 3.2C11.8 7 13 4.6 15 3c.3 3.4 3.5 5.6 3.5 10.6 0 4.3-2.6 7.4-6.5 7.4Z"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  pasos: '<path d="M8.5 3.5c1.5 0 2.5 1.6 2.5 4s-.9 4.5-2.5 4.5S6 10 6 7.5s1-4 2.5-4ZM15.5 9c1.5 0 2.5 1.6 2.5 4s-.9 4.5-2.5 4.5S13 15.5 13 13s1-4 2.5-4ZM6.5 14.5h4M13.5 20h4"/>',
  libro: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
  gota: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"/>',
  pesa: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  telefono: '<path d="M5 3.5h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.6 6.6l1.4-2.3 4.5 1.8V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z"/>',
  coche: '<path d="M5 16.5h14M5.5 16.5V12l2-5h9l2 5v4.5M3.5 11.5h17"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
  casa: '<path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z"/><path d="M10 20v-5.5h4V20"/>',
  papeles: '<path d="M7 3h7l4 4v14H7V3Z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  atras: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  bajada: '<path d="M7 7l10 10M17 9v8H9"/>',
  subida: '<path d="M7 17 17 7M9 7h8v8"/>',
  tema: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  temaClaro: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  google: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M9 14.5h6M12 11.5v6"/>',
  plan: '<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>',
  devoluciones: '<path d="M7 8h11l-3-3M17 16H6l3 3"/>',
  colchon: '<path d="M4 14a8 8 0 0 1 16 0v4H4v-4Z"/><path d="M8 18v2M16 18v2M9 14a3 3 0 0 1 6 0"/>',
  recargar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
  enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  copo: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2"/>',
  tareas: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  contactos: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6V3Z"/><path d="M3 7h3M3 12h3M3 17h3"/><circle cx="12.5" cy="10" r="2.3"/><path d="M8.5 16.5a4 4 0 0 1 8 0"/>',
  correo: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 8 8 5.5L20 8"/>',
  salir: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  apps: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
};

export const Ico = ({ n, className = "" }) => (
  <svg
    className={`ico ${className}`}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: I[n] || "" }}
  />
);

export const Chip = ({ cls = "", children }) => <span className={`chip ${cls}`}>{children}</span>;

// True when a single card is open on its own page (/clients/life/:seccion).
export const DetalleCtx = createContext(false);

// Card header. The title opens the card's own page, whose route id matches the icon name.
export const Cabecera = ({ icono, titulo, children }) => {
  const detalle = useContext(DetalleCtx);
  return (
    <header className="t-cabeza">
      <h2>
        <Ico n={icono} />
        {detalle ? (
          <span>{titulo}</span>
        ) : (
          <Link to={`/clients/life/${icono}`} className="t-enlace" title="Abrir en pantalla completa">
            {titulo}
          </Link>
        )}
      </h2>
      {children}
    </header>
  );
};
