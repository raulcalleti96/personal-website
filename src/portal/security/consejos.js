// What each check means, how much it weighs in the score and how to fix it
export const CHECKS = {
  disponible: { grupo: "Conexión", protege: "Responde con su certificado en regla.", nombre: "Web en marcha", peso: 5, riesgo: "La web no responde o su certificado no vale.", arreglo: "Revisa el alojamiento, el DNS del dominio y que el certificado esté renovado." },
  certificado: { grupo: "Conexión", protege: "Las visitas van cifradas.", nombre: "Certificado", peso: 4, riesgo: "Si caduca, el navegador bloquea la web.", arreglo: "Comprueba que la renovación automática del alojamiento sigue activa." },
  dominio: { grupo: "Dominio y correo", protege: "El dominio sigue registrado.", nombre: "Dominio", peso: 5, riesgo: "Si caduca, pierdes la web y el correo, y otro puede registrarlo.", arreglo: "Renuévalo en tu registrador y activa la renovación automática. Si el registro no publica la fecha, ponla a mano." },
  redirige: { grupo: "Conexión", protege: "Quien entra por http pasa a la versión cifrada.", nombre: "HTTP → HTTPS", peso: 3, riesgo: "Se puede entrar sin cifrar.", arreglo: "Activa «forzar HTTPS» en el alojamiento (en Cloudflare: SSL/TLS → Edge Certificates → Always Use HTTPS)." },
  dmarc: { grupo: "Dominio y correo", protege: "Se frenan los correos que lo suplantan.", nombre: "DMARC", peso: 4, riesgo: "Alguien puede enviar correos haciéndose pasar por este dominio.", arreglo: "Añade en el DNS un registro TXT llamado _dmarc. Empieza con «v=DMARC1; p=none;» y, tras un par de semanas, sube a p=quarantine. Si el dominio nunca envía correo, usa p=reject. Para recibir informes añade «rua=mailto:» con un buzón del mismo dominio." },
  spf: { grupo: "Dominio y correo", protege: "Declarado quién puede enviar su correo.", nombre: "SPF", peso: 3, riesgo: "No se declara quién puede enviar correo del dominio.", arreglo: "Añade un registro TXT «v=spf1 … ~all» con los servidores que envían vuestro correo." },
  hsts: { grupo: "Conexión", protege: "El navegador solo entra cifrado.", nombre: "HSTS", peso: 2, riesgo: "El navegador puede intentar entrar sin cifrar.", arreglo: "Envía la cabecera Strict-Transport-Security: max-age=31536000." },
  csp: { grupo: "Navegador", protege: "Solo se ejecutan los scripts permitidos.", nombre: "Política de contenido (CSP)", peso: 2, riesgo: "Si alguien cuela un script, nada lo frena.", arreglo: "Define Content-Security-Policy. Pruébala primero en modo Report-Only, porque puede romper contenidos externos." },
  frame: { grupo: "Navegador", protege: "Otras webs no pueden meterla en un marco.", nombre: "Anti-incrustado", peso: 2, riesgo: "Otra web puede meter esta en un marco para engañar clics.", arreglo: "Envía X-Frame-Options: SAMEORIGIN." },
  nosniff: { grupo: "Navegador", protege: "Cada archivo se trata como lo que es.", nombre: "nosniff", peso: 1, riesgo: "El navegador puede interpretar un archivo como otro tipo.", arreglo: "Envía X-Content-Type-Options: nosniff." },
  referrer: { grupo: "Navegador", protege: "No se filtran direcciones internas.", nombre: "Referrer-Policy", peso: 1, riesgo: "Las direcciones internas se filtran a webs externas.", arreglo: "Envía Referrer-Policy: strict-origin-when-cross-origin." },
  permisos: { grupo: "Navegador", protege: "Cámara, micrófono y ubicación limitados.", nombre: "Permissions-Policy", peso: 1, riesgo: "Cámara, micrófono o ubicación sin limitar.", arreglo: "Envía Permissions-Policy: camera=(), microphone=(), geolocation=()." },
};

const VALOR = { ok: 1, aviso: 0.5, mal: 0 };

// 0..100 over the checks that could be made; null if none
export const puntua = (checks) => {
  let suma = 0;
  let total = 0;
  for (const c of checks) {
    if (!(c.estado in VALOR)) continue;
    const p = CHECKS[c.id]?.peso ?? 1;
    suma += p * VALOR[c.estado];
    total += p;
  }
  return total ? Math.round((100 * suma) / total) : null;
};

export const GRUPOS = ["Conexión", "Navegador", "Dominio y correo"];

export const tono = (n) => (n === null ? "sindatos" : n >= 85 ? "ok" : n >= 60 ? "aviso" : "mal");

// Everything to fix, worst first
export const pendientes = (sites) =>
  sites
    .flatMap((s) => (s.ultimo?.checks || []).filter((c) => c.estado === "mal" || c.estado === "aviso").map((c) => ({ ...c, site: s })))
    .sort((a, b) => (a.estado === b.estado ? (CHECKS[b.id]?.peso ?? 1) - (CHECKS[a.id]?.peso ?? 1) : a.estado === "mal" ? -1 : 1));
