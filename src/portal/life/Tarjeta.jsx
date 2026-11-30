import { useEffect, useRef, useState } from "react";
import { eur, num } from "./util.jsx";

// A card that fades in (class "visto") the first time it scrolls into view.
export const Tarjeta = ({ id, className = "", children, ...rest }) => {
  const ref = useRef(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisto(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      (ents) => {
        if (ents.some((e) => e.isIntersecting)) {
          setVisto(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} className={`tarjeta ${className} ${visto ? "visto" : ""}`} {...rest}>
      {children}
    </section>
  );
};

// Number that counts up when it appears. fmt: "eur" | "eur2" | "num"
export const Cuenta = ({ valor, fmt = "num" }) => {
  const f = (v) => (fmt === "eur" ? eur(v) : fmt === "eur2" ? eur(v, true) : num(v));
  const [txt, setTxt] = useState(f(0));
  const ref = useRef(null);
  const yaContado = useRef(false); // after the first count-up, later changes just show the new value
  useEffect(() => {
    const el = ref.current;
    let raf;
    let started = false;
    if (yaContado.current) {
      setTxt(f(valor));
      return undefined;
    }
    const run = () => {
      if (started) return;
      started = true;
      yaContado.current = true;
      const t0 = performance.now();
      const dur = 1100;
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        setTxt(f(valor * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(paso);
        else setTxt(f(valor));
      };
      raf = requestAnimationFrame(paso);
    };
    if (!el || typeof IntersectionObserver === "undefined") {
      setTxt(f(valor));
      return undefined;
    }
    const obs = new IntersectionObserver((ents) => ents.some((e) => e.isIntersecting) && (run(), obs.disconnect()), { threshold: 0.12 });
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, fmt]);
  return <span ref={ref}>{txt}</span>;
};
