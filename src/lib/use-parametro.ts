"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const clave = (ruta: string, nombre: string) => `mina-gestor:filtro:${ruta}:${nombre}`;

function guardado(ruta: string, nombre: string): string | null {
  try {
    return window.sessionStorage.getItem(clave(ruta, nombre));
  } catch {
    return null;
  }
}

/** Cambia un parámetro de la dirección sin recargar ni agregar un paso al botón "atrás". */
function escribirEnUrl(nombre: string, valor: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (valor === null) params.delete(nombre);
  else params.set(nombre, valor);
  const q = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
}

/**
 * Un filtro o una pestaña guardados en la dirección de la página (por ejemplo `?periodo=mes-anterior`):
 * se conservan al recargar o volver atrás, y se pueden compartir con un enlace.
 * Si se entra desde el menú (sin el parámetro), se recupera lo último que se eligió en esa página durante la sesión.
 * El valor por defecto no se escribe, para que la dirección quede limpia.
 */
export function useParametro<T extends string>(nombre: string, porDefecto: T, validos?: readonly T[]): [T, (v: T) => void] {
  const params = useSearchParams();
  const ruta = usePathname();
  const crudo = params.get(nombre);
  const esValido = (v: string | null): v is T => v !== null && (!validos || (validos as readonly string[]).includes(v));
  const valor = esValido(crudo) ? crudo : porDefecto;

  const cambiar = useCallback(
    (v: T) => {
      escribirEnUrl(nombre, v === porDefecto ? null : v);
      try {
        window.sessionStorage.setItem(clave(ruta, nombre), v);
      } catch {
        // Sin almacenamiento (modo privado): basta con la dirección.
      }
    },
    [nombre, porDefecto, ruta],
  );

  // Entró sin el parámetro (desde el menú): se recupera lo último elegido en esta página.
  const falta = crudo === null;
  useEffect(() => {
    if (!falta) return;
    const previo = guardado(ruta, nombre);
    if (previo !== null && previo !== porDefecto && (!validos || (validos as readonly string[]).includes(previo))) {
      escribirEnUrl(nombre, previo);
    }
    // `validos` es una lista constante en cada uso; no hace falta repetir el efecto si cambia su referencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [falta, ruta, nombre, porDefecto]);

  return [valor, cambiar];
}
