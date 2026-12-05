"use server";
// Consultas (solo lectura): recargar los datos y pedir el histórico.

import { cargarDatos, cargarHistoricoAntesDe, type Historico } from "../cargar-datos";
import { puedeConsultar } from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type { DatosApp } from "@/lib/types";
import { conPermiso, fecha } from "./comun";

// Consultas (solo lectura)

/**
 * Vuelve a cargar lo que el usuario puede ver, con lo que otros registraron después de que abrió la página.
 * Es la misma carga del inicio de sesión: cada rol recibe solo lo suyo.
 */
export async function recargarDatos(): Promise<Resultado<DatosApp>> {
  return conPermiso(() => true, (u) => cargarDatos(u));
}

/** Producción y despachos anteriores a la carga inicial, para "Todo el histórico". Solo lectura. */
export async function cargarHistorico(antesDe: string): Promise<Resultado<Historico>> {
  return conPermiso(puedeConsultar, async () => cargarHistoricoAntesDe(fecha.parse(antesDe)));
}
