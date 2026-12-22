// Writes the site's Content-Security-Policy into firebase.json. Runs after `vite build`: inline scripts
// are allowed one by one by their hash, so they are recalculated on every build.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const SUPABASE = "blhsmlnypfpkeggzavzn.supabase.co";

// index.html, plus the self-contained review page that Empire Test shows in an iframe (not in the repo)
const paginas = ["dist/index.html"];
if (existsSync("src/portal/test")) {
  paginas.push(...readdirSync("src/portal/test").filter((f) => f.endsWith(".html")).map((f) => `src/portal/test/${f}`));
}
const hashes = paginas.flatMap((p) => {
  const html = readFileSync(p, "utf8").replace(/\r\n?/g, "\n");
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
});

const csp = Object.entries({
  "default-src": ["'self'"],
  "script-src": ["'self'", "https://www.googletagmanager.com", ...hashes],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "media-src": ["'self'", "blob:", "https:"],
  "connect-src": [
    "'self'",
    `https://${SUPABASE}`,
    `wss://${SUPABASE}`,
    "https://api.github.com",
    "https://raw.githubusercontent.com",
    "https://api.spotify.com",
    "https://accounts.spotify.com",
    "https://nominatim.openstreetmap.org",
    "https://api.open-meteo.com",
    "https://www.googletagmanager.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
  ],
  "frame-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'self'"],
})
  .map(([k, v]) => `${k} ${v.join(" ")}`)
  .join("; ");

const config = JSON.parse(readFileSync("firebase.json", "utf8"));
const cabeceras = config.hosting.headers.find((h) => h.source === "**").headers;
const actual = cabeceras.find((h) => h.key === "Content-Security-Policy");
if (actual) actual.value = csp;
else cabeceras.push({ key: "Content-Security-Policy", value: csp });
writeFileSync("firebase.json", JSON.stringify(config, null, 2) + "\n");
console.log(`CSP escrita en firebase.json (${hashes.length} scripts en línea)`);
