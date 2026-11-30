import "server-only";
import { db } from "./db";

/**
 * Anota una acción en el registro de actividad. Nunca hace fallar la acción principal:
 * si no se puede anotar, se deja constancia en el registro del servidor y se sigue.
 */
export async function anotar(usuario: { id: string; nombre: string } | null, accion: string, detalle = "") {
  try {
    await db.actividad.create({
      data: { usuarioId: usuario?.id ?? null, usuario: usuario?.nombre ?? "—", accion, detalle: detalle.slice(0, 2000) },
    });
  } catch (e) {
    console.error("[actividad]", e);
  }
}

const nombres = new Map<string, string>();

/** Nombre de una mina para el detalle de la actividad (se recuerda para no consultar cada vez). */
export async function nombreMina(minaId: string) {
  const conocido = nombres.get(minaId);
  if (conocido) return conocido;
  const mina = await db.mina.findUnique({ where: { id: minaId }, select: { nombre: true } });
  const nombre = mina?.nombre ?? minaId;
  nombres.set(minaId, nombre);
  return nombre;
}

export interface FilaActividad {
  id: string;
  fecha: string;
  usuario: string;
  accion: string;
  detalle: string;
}

/** Las últimas anotaciones, de la más reciente a la más antigua. */
export async function ultimaActividad(limite = 500): Promise<FilaActividad[]> {
  const filas = await db.actividad.findMany({ orderBy: { fecha: "desc" }, take: limite });
  return filas.map((f) => ({ id: f.id, fecha: f.fecha.toISOString(), usuario: f.usuario, accion: f.accion, detalle: f.detalle }));
}
