import { useEffect, useRef } from "react";

// Falling snow on a full-screen canvas. Ignores the mouse, pauses when the tab is hidden and
// is not drawn at all if the system asks for reduced motion.
const Nieve = ({ claro }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const cv = ref.current;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, raf, copos = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const crea = () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 2.6, v: 0.35 + Math.random() * 1.1, f: Math.random() * Math.PI * 2, a: 0.4 + Math.random() * 0.5 });
    const ajusta = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = W + "px";
      cv.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(110, Math.round(W / 14));
      copos = Array.from({ length: n }, crea);
    };
    const pinta = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.shadowColor = claro ? "rgba(40,60,80,.45)" : "rgba(255,255,255,.6)";
      ctx.shadowBlur = claro ? 2 : 4;
      copos.forEach((c) => {
        c.f += 0.012;
        c.y += c.v;
        c.x += Math.sin(c.f) * 0.5 + 0.12;
        if (c.y > H + 6) Object.assign(c, crea(), { y: -6 });
        if (c.x > W + 6) c.x = -6;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${c.a})`;
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      });
      raf = requestAnimationFrame(pinta);
    };
    const visibilidad = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(pinta);
    };
    ajusta();
    raf = requestAnimationFrame(pinta);
    window.addEventListener("resize", ajusta);
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", ajusta);
      document.removeEventListener("visibilitychange", visibilidad);
    };
  }, [claro]);
  return <canvas ref={ref} className="nieve" aria-hidden="true" />;
};

export default Nieve;
