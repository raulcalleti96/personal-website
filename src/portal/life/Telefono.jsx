import { useEffect, useMemo, useRef, useState } from "react";
import { buscaPaises, juntaTelefono, paisPorIso, separaTelefono } from "./paises";

// Mobile number with a country selector (flag + prefix) that can be searched by name or by prefix:
// typing "34" finds España, "mex" finds México. The value is stored as "+34 600 111 222".
const Telefono = ({ valor, onCambia, etiqueta = "Móvil" }) => {
  const inicial = useMemo(() => separaTelefono(valor), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [iso, setIso] = useState(inicial.iso);
  const [nacional, setNacional] = useState(inicial.nacional);
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [activo, setActivo] = useState(0);
  const raiz = useRef(null);
  const lista = useRef(null);
  const pais = paisPorIso(iso);
  const resultados = useMemo(() => buscaPaises(q), [q]);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => raiz.current && !raiz.current.contains(e.target) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);
  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const elige = (p) => {
    setIso(p.iso);
    setAbierto(false);
    setQ("");
    onCambia(juntaTelefono(p.dial, nacional));
  };
  const teclas = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((a) => Math.min(a + 1, resultados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (resultados[activo]) elige(resultados[activo]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setAbierto(false);
    }
  };

  return (
    <div className="ct-tel" ref={raiz}>
      <span className="ct-tel-etiqueta">{etiqueta}</span>
      <div className="ct-tel-caja">
        <button type="button" className="ct-prefijo" onClick={() => { setAbierto((a) => !a); setActivo(0); }} aria-haspopup="listbox" aria-expanded={abierto} aria-label={`Prefijo: ${pais.nombre} +${pais.dial}`}>
          <span className="ct-bandera">{pais.bandera}</span>
          <span>+{pais.dial}</span>
          <span className="ct-flecha">▾</span>
        </button>
        <input
          type="tel"
          inputMode="tel"
          value={nacional}
          onChange={(e) => {
            setNacional(e.target.value);
            onCambia(juntaTelefono(pais.dial, e.target.value));
          }}
          maxLength={20}
          placeholder="600 000 000"
          autoComplete="off"
          aria-label={`${etiqueta} sin prefijo`}
        />
      </div>
      {abierto && (
        <div className="ct-paises">
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setActivo(0); }}
            onKeyDown={teclas}
            placeholder="Busca un país o un prefijo (34, mex…)"
            aria-label="Buscar país o prefijo"
            autoComplete="off"
          />
          <ul role="listbox" ref={lista}>
            {resultados.length === 0 && <li className="vacio">Ningún país coincide</li>}
            {resultados.map((p, i) => (
              <li key={p.iso} role="option" aria-selected={i === activo} className={p.iso === iso ? "actual" : ""} onMouseDown={(e) => { e.preventDefault(); elige(p); }} onMouseEnter={() => setActivo(i)}>
                <span className="ct-bandera">{p.bandera}</span>
                <span className="ct-pais">{p.nombre}</span>
                <span className="ct-dial">+{p.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Telefono;
