import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";

const KEY = "empire_life:";
const leer = (k) => {
  try {
    const v = localStorage.getItem(KEY + k);
    return v === null ? null : JSON.parse(v);
  } catch {
    return null;
  }
};
const escribir = (k, v) => {
  try {
    localStorage.setItem(KEY + k, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};

// One private JSON document per user in a Supabase table (user_id, data). Loads on mount, saves
// 600 ms after the last edit, and keeps a local copy as a fallback if the cloud save fails.
// Returns { doc, listo, editar }: doc is `vacio` until something is saved.
export const useDoc = ({ tabla, local, valido, vacio, userId, onError }) => {
  const [doc, setDoc] = useState(undefined);
  const ref = useRef(undefined);
  const timer = useRef();

  useEffect(() => {
    let vivo = true;
    (async () => {
      let d = null;
      try {
        const { data, error } = await supabase.from(tabla).select("data").maybeSingle();
        if (!error && data && valido(data.data)) d = data.data;
      } catch {
        /* table missing or offline: use the local copy */
      }
      if (!d) {
        const l = leer(local);
        if (valido(l)) d = l;
      }
      if (vivo) {
        ref.current = d;
        setDoc(d);
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, tabla]);

  const editar = useCallback(
    (fn) => {
      const next = fn(ref.current ?? vacio);
      ref.current = next;
      setDoc(next);
      escribir(local, next);
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const { error } = await supabase.from(tabla).upsert({ user_id: userId, data: next, updated_at: new Date().toISOString() });
        if (error) onError?.();
      }, 600);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, tabla, local],
  );

  return { doc: doc ?? vacio, listo: doc !== undefined, editar };
};
