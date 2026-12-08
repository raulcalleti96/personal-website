import { Link, Navigate, useParams } from "react-router-dom";
import Hero from "./Hero";
import { useLife } from "./LifeContext";
import { FinDinero, Plan, Devoluciones, Colchon } from "./FinanceCards";
import CalendarCard from "./CalendarCard";
import { Dinero, Suscripciones, Huchas } from "./MoneyCards";
import { Habitos } from "./HabitsHealth";
import Tareas from "./TasksCard";
import Historico from "./Historico";
import { Contactos, ContactosCard } from "./Contactos";
import { Vence, Objetivos, Datos, Nota } from "./LifeCards";
import { Ico } from "./util.jsx";

const DETALLE = {
  calendario: CalendarCard,
  vence: () => <Vence detalle />,
  dinero: () => <DineroDetalle />,
  suscripciones: Suscripciones,
  habitos: Habitos,
  tareas: () => <Tareas detalle />,
  objetivos: Objetivos,
  ahorro: Huchas,
  historico: Historico,
  contactos: Contactos,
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
  const { fin, hab, goals, tareas, contactos, agendasApi } = useLife();
  if (fin === undefined || !hab.listo || !goals.listo || !tareas.listo || !contactos.listo || agendasApi.agendas === undefined) return null;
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
        <Tareas />
        <Suscripciones />
        <Objetivos />
        {fin ? <Colchon /> : <Huchas />}
        <Datos />
        <ContactosCard />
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
