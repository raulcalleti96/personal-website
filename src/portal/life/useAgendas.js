import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./agendasApi";

// State of the address books (own and shared) and their contacts.
//   agendas: undefined = loading, null = the tables are not there yet, [] = none, [...] = agendas
// `legado` is the old private contact document: when the tables exist and the user has no agenda yet,
// its contacts are moved into a first agenda ("Mis contactos") and the document is emptied.
export const useAgendas = ({ userId, avisar, legado }) => {
  const [agendas, setAgendas] = useState(undefined);
  const [contactos, setContactos] = useState({}); // agendaId -> rows
  const cargando = useRef(new Set());
  const ref = useRef({});

  const recargar = useCallback(async (reclamar = false) => {
    if (reclamar === true) await api.reclamar(); // pending invitations for my e-mail become agendas
    const { data, error } = await api.listarAgendas();
    setAgendas(error ? null : data);
    return data;
  }, []);
  useEffect(() => {
    recargar(true);
  }, [recargar, userId]);

  const fijar = useCallback((fn) => {
    ref.current = fn(ref.current);
    setContactos(ref.current);
  }, []);

  const cargarContactos = useCallback(
    async (ids, forzar = false) => {
      const faltan = ids.filter((id) => (forzar || !(id in ref.current)) && !cargando.current.has(id));
      await Promise.all(
        faltan.map(async (id) => {
          cargando.current.add(id);
          const { data } = await api.listarContactos(id);
          cargando.current.delete(id);
          if (data) fijar((m) => ({ ...m, [id]: data }));
        }),
      );
    },
    [fijar],
  );

  const crearAgenda = useCallback(
    async ({ nombre, color }) => {
      const { data, error } = await api.crearAgenda({ nombre: nombre.trim(), color: color || "coral" });
      if (error || !data) {
        avisar("No se pudo crear la agenda");
        return null;
      }
      setAgendas((l) => [...(l || []), data]);
      fijar((m) => ({ ...m, [data.id]: [] }));
      return data;
    },
    [avisar, fijar],
  );
  const actualizarAgenda = useCallback(
    async (id, patch) => {
      setAgendas((l) => (l || []).map((a) => (a.id === id ? { ...a, ...patch } : a)));
      const { error } = await api.actualizarAgenda(id, patch);
      if (error) avisar("No se pudo guardar el cambio de la agenda");
    },
    [avisar],
  );
  const borrarAgenda = useCallback(
    async (id) => {
      const { error } = await api.borrarAgenda(id);
      if (error) return avisar("No se pudo borrar la agenda");
      setAgendas((l) => (l || []).filter((a) => a.id !== id));
      fijar((m) => {
        const r = { ...m };
        delete r[id];
        return r;
      });
    },
    [avisar, fijar],
  );

  // rows → contacts ({ nombre, movil, direcciones }) of one agenda
  const anadirContactos = useCallback(
    async (agendaId, lista) => {
      const filas = lista.map((c) => ({ agenda_id: agendaId, nombre: c.nombre, movil: c.movil || "", direcciones: c.direcciones || [] }));
      const { data, error } = await api.insertarContactos(filas);
      if (error) {
        avisar("No se pudo guardar en la agenda");
        return null;
      }
      fijar((m) => ({ ...m, [agendaId]: [...(m[agendaId] || []), ...data] }));
      return data;
    },
    [avisar, fijar],
  );
  const editarContacto = useCallback(
    async (agendaIdAntes, id, patch) => {
      const { error } = await api.actualizarContacto(id, patch);
      if (error) return avisar("No se pudo guardar el contacto");
      fijar((m) => {
        const r = { ...m };
        const fila = (r[agendaIdAntes] || []).find((x) => x.id === id);
        if (!fila) return m;
        const nueva = { ...fila, ...patch };
        r[agendaIdAntes] = r[agendaIdAntes].filter((x) => x.id !== id);
        const destino = nueva.agenda_id;
        r[destino] = [...(r[destino] || []), nueva];
        return r;
      });
    },
    [avisar, fijar],
  );
  const quitarContacto = useCallback(
    async (agendaId, id) => {
      const { error } = await api.borrarContacto(id);
      if (error) return avisar("No se pudo borrar el contacto");
      fijar((m) => ({ ...m, [agendaId]: (m[agendaId] || []).filter((x) => x.id !== id) }));
    },
    [avisar, fijar],
  );

  // One-time move of the old private document into a first agenda
  const migrado = useRef(false);
  useEffect(() => {
    if (migrado.current || !Array.isArray(agendas) || !legado?.listo) return;
    const viejos = legado.doc.contactos;
    if (!viejos.length) return;
    migrado.current = true;
    (async () => {
      // Into the first agenda of mine if there is one, else into a new one
      const a = agendas.find((x) => x.owner_id === userId) || (await crearAgenda({ nombre: "Mis contactos", color: "coral" }));
      if (!a) return;
      const nuevos = await anadirContactos(
        a.id,
        viejos.map((c) => ({ nombre: c.nombre, movil: c.movil ?? c.telefono ?? "", direcciones: c.direcciones || [] })),
      );
      if (nuevos) {
        legado.editar((d) => ({ ...d, contactos: [] }));
        avisar(`Tus ${nuevos.length} contactos pasan a la agenda «${a.nombre}»`);
      }
    })();
  }, [agendas, userId, legado, crearAgenda, anadirContactos, avisar]);

  return { agendas, contactos, recargar, cargarContactos, crearAgenda, actualizarAgenda, borrarAgenda, anadirContactos, editarContacto, quitarContacto };
};
