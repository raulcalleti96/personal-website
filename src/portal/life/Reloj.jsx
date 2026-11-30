import { useEffect, useState } from "react";
import { useLife } from "./LifeContext";

const dos = (n) => String(n).padStart(2, "0");

// Big live clock. With ?hora=11:40 in the address it stays frozen at that time (for testing).
const Reloj = () => {
  const { AHORA } = useLife();
  const fija = new URLSearchParams(window.location.search).has("hora");
  const [ahora, setAhora] = useState(fija ? AHORA : new Date());
  useEffect(() => {
    if (fija) return undefined;
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, [fija]);
  return (
    <div className="reloj" aria-label={`Son las ${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`}>
      <strong>{dos(ahora.getHours())}<i>:</i>{dos(ahora.getMinutes())}</strong>
      <small>{dos(ahora.getSeconds())}</small>
    </div>
  );
};

export default Reloj;
