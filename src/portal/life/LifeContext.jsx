import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { buildData } from "./data";
import { supabase } from "../../supabaseClient";
import { colorVar, desdeIso, iso, masDias } from "./util.jsx";
import { conLinea, valido, venceReal } from "./finance";
import { enNavidad } from "./temporada";
import { useDoc } from "./useDoc";
import { useCuentas } from "./useCuentas";
import { useAgendas } from "./useAgendas";

// Everything Empire_Life saves lives in this browser (localStorage), like the Panel de vida.
const KEY = "empire_life:";
const read = (k, def) => {
  try {
    const v = localStorage.getItem(KEY + k);
    return v === null ? def : JSON.parse(v);
  } catch {
    return def;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(KEY + k, JSON.stringify(v));
  } catch {
    /* storage unavailable: the panel still works for this visit */
  }
};

const Ctx = createContext(null);
export const useLife = () => useContext(Ctx);

const EXAMPLE_WEATHER = {
  actual: { temp: 14, codigo: 3 },
  max: 16,
  min: 8,
  horas: [
    { h: 12, temp: 15, codigo: 2, lluvia: 5 },
    { h: 15, temp: 16, codigo: 3, lluvia: 20 },
    { h: 18, temp: 13, codigo: 61, lluvia: 70 },
    { h: 21, temp: 10, codigo: 61, lluvia: 60 },
  ],
  lluviaDesde: 18,
  ejemplo: true,
};

export const LifeProvider = ({ session, children }) => {
  const user = session?.user;
  // First name shown in the greeting. VITE_LIFE_NAME wins (to get accents right, e.g. "Raúl");
  // otherwise the account's name or e-mail with a capital first letter.
  const crudo = user?.user_metadata?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "";
  const nombre = import.meta.env.VITE_LIFE_NAME || crudo.charAt(0).toUpperCase() + crudo.slice(1);

  // ?hora=11:40 makes the panel think it is that time and freezes it (handy for testing).
  const fija = useMemo(() => {
    const h = new URLSearchParams(window.location.search).get("hora");
    if (!h || !/^\d{1,2}:\d{2}$/.test(h)) return null;
    const d = new Date();
    const [hh, mm] = h.split(":").map(Number);
    d.setHours(hh, mm, 0, 0);
    return d;
  }, []);
  // "Now" moves on by itself: every 10 s, and straight away when the tab becomes visible again
  const [AHORA, setAhora] = useState(() => fija ?? new Date());
  useEffect(() => {
    if (fija) return undefined;
    const tic = () => setAhora(new Date());
    const id = setInterval(tic, 10000);
    const alVolver = () => {
      if (!document.hidden) tic();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [fija]);
  // Midnight: HOY only changes when the date does, so nothing is recomputed on every tick
  const diaClave = iso(AHORA);
  const HOY = useMemo(() => {
    const d = new Date(AHORA);
    d.setHours(0, 0, 0, 0);
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diaClave]);
  const horaActual = AHORA.getHours();

  const D = useMemo(() => buildData(HOY, nombre), [HOY, nombre]);
  // Christmas season (Thanksgiving to 7 Jan). ?navidad=1 / ?navidad=0 forces it on or off, for testing.
  const navidad = useMemo(() => {
    const f = new URLSearchParams(window.location.search).get("navidad");
    return f === "1" ? true : f === "0" ? false : enNavidad(HOY);
  }, [HOY]);

  const [vence, setVence] = useState(() => read("vence", {}));
  const [gastos, setGastos] = useState(() => read("gastos", []));
  const [nota, setNota] = useState(() => read("nota", ""));
  const [vistaCal, setVistaCal] = useState(() => read("vistaCal", "semana"));
  const [tema, setTema] = useState(() => read("tema", "dark"));
  const [fiesta, setFiesta] = useState(() => read("fiesta", true));

  // Real finance plan: a private document in Supabase (table life_finance, one row per user).
  // undefined = still loading, null = none yet (the panel shows its sample data).
  const [fin, setFinState] = useState(undefined);
  const finRef = useRef(undefined);
  const setFin = useCallback((doc) => {
    finRef.current = doc;
    setFinState(doc);
  }, []);
  const timerFin = useRef();
  const userId = user?.id;
  useEffect(() => {
    let vivo = true;
    (async () => {
      let doc = null;
      try {
        const { data, error } = await supabase.from("life_finance").select("data").maybeSingle();
        if (!error && data && valido(data.data)) doc = data.data;
      } catch {
        /* table not created yet: fall through to the local copy */
      }
      if (!doc) {
        const local = read("finanzas", null);
        if (valido(local)) doc = local;
      }
      if (vivo) setFin(doc);
    })();
    return () => {
      vivo = false;
    };
  }, [userId, setFin]);

  const [aviso, setAviso] = useState("");
  const tAviso = useRef();
  const avisar = useCallback((txt) => {
    setAviso(txt);
    clearTimeout(tAviso.current);
    tAviso.current = setTimeout(() => setAviso(""), 2200);
  }, []);

  // Habits: the user's own list (starts empty) and what they ticked, one private document
  const VACIO_HAB = useMemo(() => ({ version: 1, habitos: [], dias: {} }), []);
  const hab = useDoc({
    tabla: "life_habits",
    local: "habitos2",
    valido: (d) => Boolean(d) && Array.isArray(d.habitos) && typeof d.dias === "object",
    vacio: VACIO_HAB,
    userId,
    onError: () => avisar("No se pudieron guardar los hábitos en la nube: quedan en este navegador"),
  });

  // Tasks: the user's own to-do list (starts empty), one private document
  const VACIO_TAREAS = useMemo(() => ({ version: 1, tareas: [] }), []);
  const tareas = useDoc({
    tabla: "life_tasks",
    local: "tareas2",
    valido: (d) => Boolean(d) && Array.isArray(d.tareas),
    vacio: VACIO_TAREAS,
    userId,
    onError: () => avisar("No se pudieron guardar las tareas en la nube: quedan en este navegador"),
  });

  // Goals of the year: the user's own list (starts empty), one private document
  const VACIO_OBJ = useMemo(() => ({ version: 1, objetivos: [] }), []);
  const goals = useDoc({
    tabla: "life_goals",
    local: "objetivos2",
    valido: (d) => Boolean(d) && Array.isArray(d.objetivos),
    vacio: VACIO_OBJ,
    userId,
    onError: () => avisar("No se pudieron guardar los objetivos en la nube: quedan en este navegador"),
  });

  // Contacts: the user's own address book (starts empty), one private document
  const VACIO_CONTACTOS = useMemo(() => ({ version: 1, contactos: [] }), []);
  const contactos = useDoc({
    tabla: "life_contacts",
    local: "contactos2",
    valido: (d) => Boolean(d) && Array.isArray(d.contactos),
    vacio: VACIO_CONTACTOS,
    userId,
    onError: () => avisar("No se pudieron guardar los contactos en la nube: quedan en este navegador"),
  });

  // Address books (own and shared) with their contacts; `contactos` above is the old private document
  const agendasApi = useAgendas({ userId, avisar, legado: contactos });

  // Bank accounts (own and shared) with their movements
  const cuentasApi = useCuentas({ userId, avisar });

  const guardarFin = useCallback(
    (doc) => {
      write("finanzas", doc); // local copy, also the fallback if the cloud save fails
      clearTimeout(timerFin.current);
      timerFin.current = setTimeout(async () => {
        const { error } = await supabase.from("life_finance").upsert({ user_id: userId, data: doc, updated_at: new Date().toISOString() });
        if (error) avisar("No se pudo guardar en la nube: queda en este navegador");
      }, 600);
    },
    [userId, avisar],
  );
  const editarFin = useCallback(
    (fn) => {
      if (!finRef.current) return;
      const next = fn(finRef.current);
      setFin(next);
      guardarFin(next);
    },
    [guardarFin, setFin],
  );
  const importarFin = useCallback(
    (doc) => {
      setFin(doc);
      guardarFin(doc);
    },
    [guardarFin, setFin],
  );

  // Calendar: the user's secret iCal links live in life_calendar_sources; the edge function
  // life-calendar downloads them and the page keeps title, time and place of each event.
  const [fuentes, setFuentes] = useState([]);
  const [calReal, setCalReal] = useState(null);
  const [calEstado, setCalEstado] = useState("cargando"); // cargando | ninguno | ok | error (no sample agenda)
  const [calError, setCalError] = useState("");
  const [calDlg, setCalDlg] = useState(false);
  const cidDe = (f) => (/cumple|birthday/i.test(f.nombre) ? "cumples" : f.id);

  const cargarCal = useCallback(async () => {
    let src = [];
    try {
      const { data, error } = await supabase.from("life_calendar_sources").select("sources").maybeSingle();
      if (!error && Array.isArray(data?.sources)) src = data.sources;
    } catch {
      /* table not created yet: the panel keeps its sample agenda */
    }
    setFuentes(src);
    if (!src.length) {
      setCalReal(null);
      setCalEstado("ninguno");
      return;
    }
    setCalEstado("cargando");
    try {
      const { data: res, error } = await supabase.functions.invoke("life-calendar", { body: {} });
      if (error) {
        let det = error.message || "";
        try {
          const r = error.context; // the failed Response, when the function answered
          if (r && typeof r.text === "function") det = `${r.status} ${(await r.text()).slice(0, 160)}`;
        } catch {
          /* keep the generic message */
        }
        throw new Error(det);
      }
      if (!Array.isArray(res?.fuentes)) throw new Error("respuesta inesperada");
      const { parseIcs } = await import("./icsParse");
      const desde = masDias(new Date(HOY.getFullYear(), HOY.getMonth(), 1), -7);
      const hasta = masDias(HOY, 60);
      hasta.setHours(23, 59, 59);
      const eventos = [];
      const errores = [];
      src.forEach((f) => {
        const r = res.fuentes.find((x) => x.id === f.id);
        if (!r?.ok) {
          errores.push(`${f.nombre}: ${r?.error || "sin respuesta"}`);
          return;
        }
        try {
          eventos.push(...parseIcs(r.ics, cidDe(f), desde, hasta));
        } catch (e) {
          errores.push(`${f.nombre}: no se pudo leer (${e.message})`);
        }
      });
      const ahora = new Date();
      setCalReal({
        fuente: "ical",
        actualizado: `${iso(ahora)}T${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`,
        calendarios: src.map((f) => ({ id: cidDe(f), nombre: f.nombre, color: f.color })),
        eventos,
      });
      setCalError(errores.join(" · "));
      setCalEstado(errores.length === src.length ? "error" : "ok");
    } catch (e) {
      setCalError(`No se pudo conectar con la función life-calendar${e?.message ? ` (${e.message})` : ""}`);
      setCalEstado("error");
    }
  }, [HOY]);
  useEffect(() => {
    cargarCal();
  }, [cargarCal, userId]);

  const guardarFuentes = useCallback(
    async (lista) => {
      const limpia = lista
        .map((f, i) => ({ id: f.id || `c${Date.now().toString(36)}${i}`, nombre: f.nombre.trim() || `Calendario ${i + 1}`, color: f.color || "azul", url: f.url.trim() }))
        .filter((f) => f.url);
      const { error } = await supabase.from("life_calendar_sources").upsert({ user_id: userId, sources: limpia, updated_at: new Date().toISOString() });
      if (error) {
        avisar("No se pudieron guardar los calendarios (¿está creada la tabla?)");
        return false;
      }
      await cargarCal();
      return true;
    },
    [userId, avisar, cargarCal],
  );

  const guardar = useCallback((k, v, set) => {
    set(v);
    write(k, v);
  }, []);

  // Weather (Open-Meteo, no key). Only the city's coordinates leave the browser.
  const [tiempo, setTiempo] = useState(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tiempo") === "ejemplo") {
      setTiempo(EXAMPLE_WEATHER);
      return undefined;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3500);
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${D.persona.lat}&longitude=${D.persona.lon}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code,precipitation_probability&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FMadrid&forecast_days=1`;
    fetch(u, { signal: ctl.signal })
      .then((r) => r.json())
      .then((j) => {
        const hAhora = horaActual;
        const horas = [];
        for (let k = 1; k <= 4; k++) {
          const h = Math.min(23, hAhora + k * 3 - 2);
          if (horas.length && horas[horas.length - 1].h === h) continue;
          horas.push({ h, temp: Math.round(j.hourly.temperature_2m[h]), codigo: j.hourly.weather_code[h], lluvia: j.hourly.precipitation_probability[h] });
        }
        let lluviaDesde = null;
        for (let h = hAhora; h <= 23; h++) {
          if (j.hourly.precipitation_probability[h] >= 50) {
            lluviaDesde = h;
            break;
          }
        }
        setTiempo({
          actual: { temp: Math.round(j.current.temperature_2m), codigo: j.current.weather_code },
          max: Math.round(j.daily.temperature_2m_max[0]),
          min: Math.round(j.daily.temperature_2m_min[0]),
          horas,
          lluviaDesde,
        });
      })
      .catch(() => setTiempo(EXAMPLE_WEATHER))
      .finally(() => clearTimeout(timer));
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [D.persona.lat, D.persona.lon, horaActual]);

  // Derived helpers
  const CAL = calReal || D.calendario;
  const eventos = useMemo(
    () =>
      CAL.eventos
        .map((e) => ({ ...e, ini: desdeIso(e.inicio), fin: e.fin ? desdeIso(e.fin) : null }))
        .sort((a, b) => a.ini - b.ini),
    [CAL],
  );

  const colorCal = useCallback((id) => colorVar((CAL.calendarios.find((c) => c.id === id) || {}).color), [CAL]);

  // "Lo que vence" and its toggle, for the real plan or for the sample data
  const venceItems = useMemo(() => {
    const base = fin ? venceReal(fin, HOY) : D.vence;
    return base.map((v) => ({ ...v, hecho: fin ? false : !!vence[v.id] }));
  }, [fin, D, HOY, vence]);
  const toggleVence = (id) => {
    if (fin) {
      editarFin((doc) => conLinea(doc, id, (l) => ({ ...l, real: l.real == null ? l.importe : null })));
      avisar("Apuntado como pagado");
      return;
    }
    const nuevo = { ...vence };
    if (nuevo[id]) delete nuevo[id];
    else {
      nuevo[id] = true;
      avisar("Hecho. Uno menos.");
    }
    guardar("vence", nuevo, setVence);
  };

  const value = {
    D, HOY, AHORA, eventos, tiempo, colorCal, navidad,
    fin, editarFin, importarFin, venceItems, toggleVence, hab, goals, tareas, contactos, agendasApi, cuentasApi, userId,
    CAL, calEstado, calError, calDlg, setCalDlg, fuentes, guardarFuentes, recargarCal: cargarCal,
    estado: { vence, gastos, nota, vistaCal, tema, fiesta },
    set: {
      vence: (v) => guardar("vence", v, setVence),
      gastos: (v) => guardar("gastos", v, setGastos),
      nota: (v) => guardar("nota", v, setNota),
      vistaCal: (v) => guardar("vistaCal", v, setVistaCal),
      tema: (v) => guardar("tema", v, setTema),
      fiesta: (v) => guardar("fiesta", v, setFiesta),
    },
    avisar, aviso,
    reset: () => {
      try {
        Object.keys(localStorage).filter((k) => k.startsWith(KEY)).forEach((k) => localStorage.removeItem(k));
      } catch {
        /* nothing to clear */
      }
      window.location.reload();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
