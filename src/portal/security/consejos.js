// What each check means, how much it weighs in the score and how to fix it
export const CHECKS = {
  disponible: { nombre: "Web en marcha", peso: 5, riesgo: "La web no responde o su certificado no vale.", arreglo: "Revisa el alojamiento, el DNS del dominio y que el certificado esté renovado." },
  certificado: { nombre: "Certificado", peso: 4, riesgo: "Si caduca, el navegador bloquea la web.", arreglo: "Comprueba que la renovación automática del alojamiento sigue activa." },
  dominio: { nombre: "Dominio", peso: 5, riesgo: "Si caduca, pierdes la web y el correo, y otro puede registrarlo.", arreglo: "Renuévalo en tu registrador y activa la renovación automática. Si el registro no publica la fecha, ponla a mano." },
  redirige: { nombre: "HTTP → HTTPS", peso: 3, riesgo: "Se puede entrar sin cifrar.", arreglo: "Activa «forzar HTTPS» en el alojamiento (en Cloudflare: SSL/TLS → Edge Certificates → Always Use HTTPS)." },
  dmarc: { nombre: "DMARC", peso: 4, riesgo: "Alguien puede enviar correos haciéndose pasar por este dominio.", arreglo: "Añade en el DNS un registro TXT en _dmarc con «v=DMARC1; p=none; rua=mailto:TU_CORREO». Tras unas semanas revisando los informes, sube a p=quarantine." },
  spf: { nombre: "SPF", peso: 3, riesgo: "No se declara quién puede enviar correo del dominio.", arreglo: "Añade un registro TXT «v=spf1 … ~all» con los servidores que envían vuestro correo." },
  hsts: { nombre: "HSTS", peso: 2, riesgo: "El navegador puede intentar entrar sin cifrar.", arreglo: "Envía la cabecera Strict-Transport-Security: max-age=31536000." },
  csp: { nombre: "Política de contenido (CSP)", peso: 2, riesgo: "Si alguien cuela un script, nada lo frena.", arreglo: "Define Content-Security-Policy. Pruébala primero en modo Report-Only, porque puede romper contenidos externos." },
  frame: { nombre: "Anti-incrustado", peso: 2, riesgo: "Otra web puede meter esta en un marco para engañar clics.", arreglo: "Envía X-Frame-Options: SAMEORIGIN." },
  nosniff: { nombre: "nosniff", peso: 1, riesgo: "El navegador puede interpretar un archivo como otro tipo.", arreglo: "Envía X-Content-Type-Options: nosniff." },
  referrer: { nombre: "Referrer-Policy", peso: 1, riesgo: "Las direcciones internas se filtran a webs externas.", arreglo: "Envía Referrer-Policy: strict-origin-when-cross-origin." },
  permisos: { nombre: "Permissions-Policy", peso: 1, riesgo: "Cámara, micrófono o ubicación sin limitar.", arreglo: "Envía Permissions-Policy: camera=(), microphone=(), geolocation=()." },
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

export const tono = (n) => (n === null ? "sindatos" : n >= 85 ? "ok" : n >= 60 ? "aviso" : "mal");

// Everything to fix, worst first
export const pendientes = (sites) =>
  sites
    .flatMap((s) => (s.ultimo?.checks || []).filter((c) => c.estado === "mal" || c.estado === "aviso").map((c) => ({ ...c, site: s })))
    .sort((a, b) => (a.estado === b.estado ? (CHECKS[b.id]?.peso ?? 1) - (CHECKS[a.id]?.peso ?? 1) : a.estado === "mal" ? -1 : 1));
