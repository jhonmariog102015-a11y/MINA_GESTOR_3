"use client";

import { useEffect, type RefObject } from "react";

/**
 * Un menú hecho con <details> se cierra con clic afuera o con Esc, como cualquier menú
 * (el navegador solo lo cierra al volver a tocar el título). Con Esc el foco vuelve al título.
 */
export function useCerrarDetalles(ref: RefObject<HTMLDetailsElement | null>) {
  useEffect(() => {
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) {
        d.open = false;
        if (e instanceof KeyboardEvent) d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("click", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("click", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, [ref]);
}
