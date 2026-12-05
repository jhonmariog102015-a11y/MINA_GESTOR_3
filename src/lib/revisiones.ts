// Número de revisión de los registros: nace en 1 y sube cada vez que alguien corrige el registro.

import type { Revisable } from "@/lib/types";

/** Revisión inicial de un registro recién creado. */
export function revisionInicial(fecha: string, usuario: string, descripcion = "Registro creado"): Revisable {
  return { revision: 1, historial: [{ revision: 1, fecha, usuario, descripcion }] };
}

/** Devuelve una copia del registro con la revisión siguiente y el cambio anotado en el historial. */
export function revisar<T extends Revisable>(
  registro: T,
  cambios: Partial<Omit<T, keyof Revisable>>,
  fecha: string,
  usuario: string,
  descripcion: string,
): T {
  const revision = registro.revision + 1;
  return {
    ...registro,
    ...cambios,
    revision,
    historial: [...registro.historial, { revision, fecha, usuario, descripcion }],
  };
}

/** Describe qué cambió, por ejemplo "Coches de carbón: 8 → 10". */
export function describirCambios(
  antes: Record<string, unknown>,
  despues: Record<string, unknown>,
  etiquetas: Record<string, string>,
): string {
  return Object.keys(etiquetas)
    .filter((k) => despues[k] !== undefined && String(antes[k] ?? "") !== String(despues[k] ?? ""))
    .map((k) => `${etiquetas[k]}: ${antes[k] ?? "—"} → ${despues[k] ?? "—"}`)
    .join(". ");
}
