import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./cuentasApi";
import { configBase } from "./categorias";

// State of the user's accounts and their movements.
//   cuentas: undefined = loading, null = the tables are not there yet, [] = none, [...] = accounts
export const useCuentas = ({ userId, avisar }) => {
  const [cuentas, setCuentas] = useState(undefined);
  const [movs, setMovs] = useState({}); // accountId -> rows
  const [version, setVersion] = useState(0); // bumps when movements change
  const cargando = useRef(new Set());
  const movsRef = useRef({});

  const recargar = useCallback(async (reclamar = false) => {
    if (reclamar === true) await api.reclamarInvitaciones(); // pending invitations for my e-mail become accounts
    const { data, error } = await api.listarCuentas();
    setCuentas(error ? null : data);
    return data;
  }, []);
  useEffect(() => {
    recargar(true);
  }, [recargar, userId]);

  // Loads the movements of the accounts that are not loaded yet
  const cargarMovs = useCallback(async (ids, forzar = false) => {
    const faltan = ids.filter((id) => (forzar || !(id in movsRef.current)) && !cargando.current.has(id));
    await Promise.all(
      faltan.map(async (id) => {
        cargando.current.add(id);
        const { data } = await api.listarMovimientos(id);
        cargando.current.delete(id);
        if (data) {
          movsRef.current = { ...movsRef.current, [id]: data };
          setMovs(movsRef.current);
        }
      }),
    );
  }, []);
  const crearCuenta = useCallback(
    async ({ nombre, color, tipo, config }) => {
      const { data, error } = await api.crearCuenta({ nombre: nombre.trim(), color: color || "coral", tipo: tipo || "personal", config: config || configBase() });
      if (error || !data) {
        avisar("No se pudo crear la cuenta");
        return null;
      }
      setCuentas((l) => [...(l || []), data]);
      movsRef.current = { ...movsRef.current, [data.id]: [] };
      setMovs(movsRef.current);
      return data;
    },
    [avisar],
  );

  const actualizarCuenta = useCallback(
    async (id, patch) => {
      setCuentas((l) => (l || []).map((c) => (c.id === id ? { ...c, ...patch } : c)));
      const { error } = await api.actualizarCuenta(id, patch);
      if (error) avisar("No se pudo guardar el cambio de la cuenta");
    },
    [avisar],
  );

  const borrarCuenta = useCallback(
    async (id) => {
      const { error } = await api.borrarCuenta(id);
      if (error) return avisar("No se pudo borrar la cuenta");
      setCuentas((l) => (l || []).filter((c) => c.id !== id));
      const resto = { ...movsRef.current };
      delete resto[id];
      movsRef.current = resto;
      setMovs(resto);
      setVersion((v) => v + 1);
    },
    [avisar],
  );

  const importar = useCallback(
    async (accountId, lista) => {
      const filas = lista.map((m) => ({ account_id: accountId, fecha: m.f, concepto: m.d, importe: m.i, saldo: m.s, banco_cat: m.c || null, manual: false, clave: `${m.f}|${m.d}|${m.i}|${m.s}` }));
      const { data, error } = await api.insertarMovimientos(filas);
      if (error) {
        avisar("No se pudo importar el extracto");
        return null;
      }
      await cargarMovs([accountId], true);
      setVersion((v) => v + 1);
      return data;
    },
    [avisar, cargarMovs],
  );

  const anadirMovimiento = useCallback(
    async (accountId, { fecha, concepto, importe, categoria }) => {
      const { data, error } = await api.insertarMovimientos([{ account_id: accountId, fecha, concepto, importe, saldo: null, banco_cat: null, categoria: categoria || null, manual: true, clave: null }]);
      if (error) return avisar("No se pudo guardar el movimiento");
      await cargarMovs([accountId], true);
      setVersion((v) => v + 1);
      return data;
    },
    [avisar, cargarMovs],
  );

  const editarMovimiento = useCallback(
    async (accountId, id, patch) => {
      movsRef.current = { ...movsRef.current, [accountId]: (movsRef.current[accountId] || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) };
      setMovs(movsRef.current);
      const { error } = await api.actualizarMovimiento(id, patch);
      if (error) avisar("No se pudo guardar el cambio");
    },
    [avisar],
  );

  const quitarMovimiento = useCallback(
    async (accountId, id) => {
      const { error } = await api.borrarMovimiento(id);
      if (error) return avisar("No se pudo borrar el movimiento");
      movsRef.current = { ...movsRef.current, [accountId]: (movsRef.current[accountId] || []).filter((r) => r.id !== id) };
      setMovs(movsRef.current);
    },
    [avisar],
  );

  return { cuentas, movs, version, recargar, cargarMovs, crearCuenta, actualizarCuenta, borrarCuenta, importar, anadirMovimiento, editarMovimiento, quitarMovimiento };
};
