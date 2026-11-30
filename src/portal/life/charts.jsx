// Hand-drawn SVG charts (no libraries), ported from the Panel de vida.

// Progress ring: value from 0 to 1
export const Anillo = ({ valor, tam = 120, grosor = 12, color = "var(--acento)", fondo = "var(--pista)", centro = null }) => {
  const r = (tam - grosor) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, valor));
  return (
    <svg className="anillo" viewBox={`0 0 ${tam} ${tam}`} width={tam} height={tam} aria-hidden="true">
      <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={fondo} strokeWidth={grosor} />
      <circle
        className="anillo-valor"
        cx={tam / 2}
        cy={tam / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={grosor}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c}
        style={{ "--final": c * (1 - v) }}
        transform={`rotate(-90 ${tam / 2} ${tam / 2})`}
      />
      {centro}
    </svg>
  );
};

// Vertical bars: [{valor, clase, titulo}]
export const Barras = ({ datos, alto = 120, meta = null, max = null }) => {
  const m = max ?? Math.max(...datos.map((d) => d.valor), meta ?? 0) * 1.08;
  const ancho = 100 / datos.length;
  const metaY = meta ? 100 - (meta / m) * 100 : null;
  return (
    <div className="barras" style={{ height: alto }}>
      {metaY !== null && <span className="barras-meta" style={{ top: `${metaY}%` }} />}
      {datos.map((d, i) => (
        <span
          key={i}
          className={`barra-v ${d.clase || ""}`}
          style={{ left: `${i * ancho}%`, width: `${ancho}%`, "--alto": `${(d.valor / m) * 100}%`, "--i": i }}
          title={d.titulo || ""}
        >
          <i />
        </span>
      ))}
    </div>
  );
};

// Line with area fill. Points: [{x (0-1), y (value)}]. Returns the svg plus the scale helpers.
export const area = (puntos, { ancho = 600, alto = 180, min = null, max = null, color = "var(--acento)", id = "a" } = {}) => {
  const ys = puntos.map((p) => p.y);
  const lo = min ?? Math.min(...ys);
  const hi = max ?? Math.max(...ys);
  const px = (x) => x * ancho;
  const py = (y) => alto - ((y - lo) / (hi - lo || 1)) * (alto - 8) - 4;
  const linea = puntos.map((p, i) => `${i ? "L" : "M"}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(" ");
  const ult = puntos[puntos.length - 1];
  const relleno = `${linea} L${px(ult.x).toFixed(1)},${alto} L${px(puntos[0].x).toFixed(1)},${alto} Z`;
  const svg = (extra = null) => (
    <svg className="area" viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="area-relleno" d={relleno} fill={`url(#grad-${id})`} />
      <path
        className="area-linea"
        d={linea}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pathLength="1"
      />
      {extra}
    </svg>
  );
  return { svg, px, py };
};

// Heat map: values 0..1 per day (columns = weeks)
export const Calor = ({ valores, color = "var(--verde)" }) => (
  <div className="calor" style={{ "--color": color }}>
    {valores.map((v, i) => (
      <span key={i} style={{ "--v": v === null ? 0 : v, "--i": i }} className={v === null ? "vacio" : ""} />
    ))}
  </div>
);
