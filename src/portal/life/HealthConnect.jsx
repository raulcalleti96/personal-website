import { useEffect, useRef, useState } from "react";
import { useLife } from "./LifeContext";
import { Ico } from "./util.jsx";

const URL_FUNCION = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/life-health`;

const Copiable = ({ texto, etiqueta }) => {
  const [ok, setOk] = useState(false);
  const copia = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setOk(true);
      setTimeout(() => setOk(false), 1500);
    } catch {
      /* the text stays selectable */
    }
  };
  return (
    <div className="copiable">
      <code>{texto}</code>
      <button type="button" className="boton boton-suave" onClick={copia}>{ok ? "Copiado" : etiqueta || "Copiar"}</button>
    </div>
  );
};

// Dialog that connects Apple Health: creates the ingest token and explains the iPhone Shortcut.
const HealthConnect = () => {
  const { salud, avisar } = useLife();
  const dlg = useRef(null);
  const [token, setToken] = useState(null); // shown once, only in this dialog
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (salud.dlg && !d.open) d.showModal();
    if (!salud.dlg && d.open) d.close();
  }, [salud.dlg]);

  const crea = async () => {
    setCreando(true);
    const t = await salud.crearToken();
    setCreando(false);
    if (t) setToken(t);
    else avisar("No se pudo crear el token (¿está creada la tabla life_health_tokens?)");
  };
  const cierra = () => {
    setToken(null);
    salud.setDlg(false);
    salud.recargar();
  };

  return (
    <dialog className="modal ancho" ref={dlg} onClose={cierra}>
      <h3>Conectar Apple Salud</h3>
      <p className="cal-ayuda">
        Un atajo de tu iPhone lee tus pasos, tu sueño y tu peso de Salud y los envía aquí, una vez al día. Los datos van de tu iPhone a tu cuenta, sin pasar por terceros.
      </p>

      <div className="salud-paso">
        <b>1 · Tu token personal</b>
        {token ? (
          <>
            <Copiable texto={token} />
            <p className="cal-error" style={{ color: "var(--ambar)" }}>Cópialo ahora: no se vuelve a mostrar. Quien lo tenga puede enviar datos a tu Salud.</p>
          </>
        ) : (
          <p className="cal-ayuda" style={{ marginBottom: 8 }}>
            {salud.conectado ? "Ya tienes un token creado. Si lo has perdido, crea uno nuevo: el anterior dejará de funcionar." : "Aún no has creado ninguno."}
          </p>
        )}
        <button type="button" className="boton boton-suave" onClick={crea} disabled={creando}>
          <Ico n="mas" />{creando ? "Creando…" : salud.conectado || token ? "Crear un token nuevo" : "Crear mi token"}
        </button>
      </div>

      <div className="salud-paso">
        <b>2 · La dirección a la que enviar</b>
        <Copiable texto={URL_FUNCION} />
      </div>

      <details className="cal-ayuda salud-paso">
        <summary>3 · Cómo montar el atajo en el iPhone</summary>
        <ol>
          <li>Abre <b>Atajos</b> → <b>+</b> (nuevo atajo) y llámalo «Salud a Empire_Life».</li>
          <li>Añade <b>Buscar muestras de Salud</b>: Tipo <b>Pasos</b>, Fecha de inicio <b>es hoy</b>. Después <b>Calcular estadísticas</b> → <b>Suma</b>. Renombra el resultado a «Pasos».</li>
          <li>Otra <b>Buscar muestras de Salud</b>: Tipo <b>Peso corporal</b>, ordenar por fecha de inicio (la más reciente), límite <b>1</b>. Después <b>Calcular estadísticas</b> → <b>Promedio</b>. Renómbralo «Peso».</li>
          <li>Otra <b>Buscar muestras de Salud</b>: Tipo <b>Sueño</b>, Fecha de inicio <b>en los últimos 1 día</b> y quita las muestras «En la cama» y «Despierto». Suma sus duraciones en horas y renómbralo «Sueño». Este es el paso más delicado: si ves otras opciones, mándame una captura y lo ajustamos.</li>
          <li>Añade <b>Obtener contenido de URL</b>: la dirección del paso 2, Método <b>POST</b>.
            Encabezados: <code>x-life-token</code> = tu token y <code>Content-Type</code> = <code>application/json</code>.
            Cuerpo de la solicitud: <b>JSON</b> con tres campos de tipo número: <code>pasos</code> (variable Pasos), <code>peso_kg</code> (variable Peso) y <code>sueno_horas</code> (variable Sueño).</li>
          <li>Para que corra solo: <b>Atajos → Automatización → + → Hora del día</b> (por ejemplo 23:00, a diario) → <b>Ejecutar atajo</b> → elige este → <b>Ejecutar inmediatamente</b>.</li>
        </ol>
        <p style={{ marginTop: 8 }}>
          Los campos son opcionales: puedes enviar solo los que quieras. Para probar la conexión desde un ordenador:
        </p>
        <Copiable texto={`curl -X POST ${URL_FUNCION} -H "x-life-token: TU_TOKEN" -H "Content-Type: application/json" -d '{"pasos": 1234}'`} />
      </details>

      <div className="modal-botones">
        <button type="button" className="boton boton-fuerte" onClick={() => salud.setDlg(false)}>Listo</button>
      </div>
    </dialog>
  );
};

export default HealthConnect;
