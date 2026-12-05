// Registros guardados en el celular cuando no hay señal, para enviarlos cuando vuelva la conexión.
// Se guardan por usuario (dos encargados en el mismo celular no se mezclan) y solo en este navegador.

import { fechaLarga } from "@/lib/fechas";
import { ETIQUETA_TIPO_NOVEDAD } from "@/lib/calculos";
import type { EntradaDespacho, EntradaNovedad, EntradaProduccion } from "@/lib/entradas";

/** Lo que se quiere registrar, antes de guardarlo como pendiente. */
export type NuevoRegistro =
  | { tipo: "produccion"; entrada: EntradaProduccion }
  | { tipo: "despacho"; entrada: EntradaDespacho }
  | { tipo: "novedad"; entrada: EntradaNovedad };

export type Pendiente = NuevoRegistro & {
  /** También es la clave del envío: si el servidor ya lo guardó, el reenvío no lo duplica. */
  id: string;
  guardado: string;
  /** Motivo por el que el servidor no lo aceptó (turno ya registrado, mina cerrada…). No se reintenta solo. */
  rechazo?: string;
};

const clave = (usuarioId: string) => `mg_pendientes_${usuarioId}`;
const EVENTO = "mg-pendientes";

/** Texto guardado tal cual (estable entre lecturas, para useSyncExternalStore). "" si no hay nada. */
export function leerPendientesCrudo(usuarioId: string): string {
  try {
    return localStorage.getItem(clave(usuarioId)) ?? "";
  } catch {
    return "";
  }
}

export function interpretarPendientes(crudo: string): Pendiente[] {
  try {
    const lista = crudo ? (JSON.parse(crudo) as unknown) : [];
    return Array.isArray(lista) ? (lista as Pendiente[]) : [];
  } catch {
    return [];
  }
}

export const leerPendientes = (usuarioId: string) => interpretarPendientes(leerPendientesCrudo(usuarioId));

export function guardarPendientes(usuarioId: string, lista: Pendiente[]) {
  try {
    if (lista.length === 0) localStorage.removeItem(clave(usuarioId));
    else localStorage.setItem(clave(usuarioId), JSON.stringify(lista));
  } catch {
    // Sin espacio o almacenamiento bloqueado: no hay nada más que hacer en el navegador.
  }
  window.dispatchEvent(new Event(EVENTO));
}

/** Avisa cuando cambian los pendientes (en esta pestaña o en otra). */
export function suscribirPendientes(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

export function nuevoPendiente(p: NuevoRegistro): Pendiente {
  return { ...p, id: crypto.randomUUID(), guardado: new Date().toISOString() };
}

/** Clave con la que se envía: la de la entrada o, en los guardados antes de existir la clave, el id. */
export const claveDe = (p: Pendiente) => p.entrada.clave ?? p.id;

/** Los que todavía se intentan enviar solos (los rechazados esperan a que el encargado decida). */
export const porEnviar = (lista: Pendiente[]) => lista.filter((p) => !p.rechazo);
export const rechazados = (lista: Pendiente[]) => lista.filter((p) => p.rechazo);

/** Describe un pendiente para mostrarlo en la lista ("Turno 2 del 30 nov"). */
export function describirPendiente(p: Pendiente) {
  switch (p.tipo) {
    case "produccion":
      return `Producción, turno ${p.entrada.turno} del ${fechaLarga(p.entrada.fecha)}: ${p.entrada.cochesCarbon} coches de carbón y ${p.entrada.cochesPena} de peña`;
    case "despacho":
      return `Despacho del ${fechaLarga(p.entrada.fecha)}: ${p.entrada.viajes} ${p.entrada.viajes === 1 ? "viaje" : "viajes"}, ${p.entrada.toneladas} t${p.entrada.placa ? `, placa ${p.entrada.placa}` : ""}`;
    case "novedad":
      return `Novedad, turno ${p.entrada.turno} del ${fechaLarga(p.entrada.fecha)}: ${ETIQUETA_TIPO_NOVEDAD[p.entrada.tipo]}`;
  }
}
