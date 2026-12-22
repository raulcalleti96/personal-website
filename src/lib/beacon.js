import { supabase } from "../supabaseClient";

// Security log of the public site (IP, page and browser are recorded server side). Production only.
const HOSTS = /(^|\.)(raulnextech\.com|rsnextech\.com)$|^personal-website-89a20\.(web|firebaseapp)\.(app|com)$/;

export const anota = (tipo, ruta = window.location.pathname) => {
  if (!HOSTS.test(window.location.hostname)) return;
  let origen = "";
  try {
    const ref = document.referrer && new URL(document.referrer).hostname;
    if (ref && ref !== window.location.hostname) origen = ref;
  } catch {
    /* no referrer */
  }
  supabase.functions.invoke("security-beacon", { body: { tipo, ruta, origen } }).catch(() => {});
};
