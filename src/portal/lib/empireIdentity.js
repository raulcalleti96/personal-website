import { useEffect } from "react";

// Empire's own favicon and tab title while inside the portal (the public site keeps its own).
const ICONOS = [
  { rel: "icon", type: "image/svg+xml", href: "/empire-logo.svg" },
  { rel: "icon", type: "image/png", sizes: "32x32", href: "/empire-icon-32.png" },
  { rel: "apple-touch-icon", sizes: "180x180", href: "/empire-icon-180.png" },
];

export const useEmpireIdentity = (titulo = "Empire") => {
  useEffect(() => {
    const anterior = document.title;
    const puestos = ICONOS.map((a) => {
      const l = document.createElement("link");
      Object.entries(a).forEach(([k, v]) => l.setAttribute(k, v));
      l.dataset.empire = "1";
      document.head.appendChild(l);
      return l;
    });
    document.title = titulo;
    return () => {
      puestos.forEach((l) => l.remove());
      document.title = anterior;
    };
  }, [titulo]);
};
