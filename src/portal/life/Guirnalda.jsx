// Garland with twinkling lights draped along the top of the page. Each tile is one swag.
const TW = 230; // tile width
const P0 = [0, 3], P1 = [TW / 2, 62], P2 = [TW, 3];
const punto = (t) => [
  (1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0],
  (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1],
];
const LUCES = [0.1, 0.24, 0.38, 0.5, 0.62, 0.76, 0.9];
const COLORES = ["#FFE9A8", "#9BF0C0", "#FFFFFF", "#FFD166", "#C6F58A", "#FFE9A8", "#9BF0C0"];
const CURVA = `M${P0[0]},${P0[1]} Q${P1[0]},${P1[1]} ${P2[0]},${P2[1]}`;

const Tile = ({ n }) => (
  <svg width={TW} height="52" viewBox={`0 0 ${TW} 52`} aria-hidden="true">
    <path d={CURVA} fill="none" stroke="#1d5e3c" strokeWidth="9" strokeLinecap="round" />
    <path d={CURVA} fill="none" stroke="#2f8f5e" strokeWidth="8" strokeLinecap="round" strokeDasharray="2 2.5" />
    <path d={CURVA} fill="none" stroke="#6fd49a" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 5" opacity=".8" />
    {LUCES.map((t, i) => {
      const [x, y] = punto(t);
      const c = COLORES[(i + n) % COLORES.length];
      const d = ((i * 5 + n * 3) % 7) * 0.35;
      return (
        <g key={i} style={{ animationDelay: `${d}s` }} className="luz">
          <line x1={x} y1={y + 2} x2={x} y2={y + 7} stroke="#17472e" strokeWidth="1.4" />
          <circle cx={x} cy={y + 11} r="8" fill={c} opacity=".28" />
          <circle cx={x} cy={y + 10} r="3.6" fill={c} />
        </g>
      );
    })}
    <circle cx="0" cy="4" r="5" fill="#f2c14e" />
    <circle cx="-1.4" cy="2.6" r="1.6" fill="#fff6d6" opacity=".9" />
  </svg>
);

const Guirnalda = () => (
  <div className="guirnalda" aria-hidden="true">
    {Array.from({ length: 14 }, (_, i) => <Tile key={i} n={i} />)}
  </div>
);

export default Guirnalda;
