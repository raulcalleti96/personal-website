import { Link, Navigate, useParams } from "react-router-dom";
import Hero from "./Hero";
import { useLife } from "./LifeContext";
import { FinDinero, Plan, Devoluciones, Colchon } from "./FinanceCards";
import CalendarCard from "./CalendarCard";
import { Dinero, Suscripciones, Huchas } from "./MoneyCards";
import { Habitos, Salud } from "./HabitsHealth";
import { Vence, Objetivos, Gente, Datos, Nota } from "./LifeCards";
import { Ico } from "./util.jsx";

const DETALLE = {
  calendario: CalendarCard,
  vence: () => <Vence detalle />,
  dinero: () => <DineroDetalle />,
  suscripciones: Suscripciones,
  habitos: Habitos,
  salud: Salud,
  objetivos: Objetivos,
  gente: Gente,
  ahorro: Huchas,
  plan: Plan,
  devoluciones: Devoluciones,
  colchon: Colchon,
  datos: Datos,
  nota: Nota,
};

const DineroDetalle = () => {
  const { fin } = useLife();
  return fin ? <FinDinero detalle /> : <Dinero detalle />;
};

// /clients/life → the whole panel. With the real plan loaded the money cards show it,
// otherwise the sample ones stay.
const Life = () => {
  const { fin, hab, salud } = useLife();
  if (fin === undefined || !hab.listo || salud.dias === undefined) return null;
  return (
    <>
      <Hero />
      <div className="rejilla">
        <CalendarCard />
        <Vence />
        {fin ? <FinDinero /> : <Dinero />}
        {fin && <Plan />}
        {fin && <Devoluciones />}
        <Habitos />
        <Salud />
        <Suscripciones />
        <Objetivos />
        <Gente />
        {fin ? <Colchon /> : <Huchas />}
        <Datos />
        <Nota />
      </div>
    </>
  );
};

// /clients/life/:seccion → one card on its own page
export const LifeDetalle = () => {
  const { seccion } = useParams();
  if (seccion === "hoy") return <Navigate to="/clients/life" replace />;
  const Card = DETALLE[seccion];
  if (!Card) return <Navigate to="/clients/life" replace />;
  return (
    <>
      <div className="detalle-barra">
        <Link to="/clients/life"><Ico n="atras" />Volver al panel</Link>
      </div>
      <div className="rejilla detalle"><Card /></div>
    </>
  );
};

export default Life;
