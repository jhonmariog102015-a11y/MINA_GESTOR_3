import "server-only";
// Piezas comunes de las acciones del servidor: el envoltorio conPermiso (sesión, permiso, errores y registro
// de actividad), la clave de envío de los registros del celular y las validaciones compartidas.
// No lleva "use server": nada de aquí se puede llamar desde el navegador.

import { z } from "zod";
import { db } from "../db";
import { obtenerUsuarioActual } from "../auth";
import * as mapa from "../mapeo";
import { anotar } from "../actividad";
import { hoyEnColombia } from "@/lib/fechas";
import { ORDEN_TIPOS_CARBON } from "@/lib/regalias";
import type { Resultado } from "@/lib/resultado";
import type { Rol, TipoCarbon, UsuarioSesion } from "@/lib/types";

// Infraestructura

export class ErrorDeAccion extends Error {}

export function codigoPrisma(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : undefined;
}

/** Qué anotar en el registro de actividad cuando la acción sale bien. */
interface Nota<T> {
  accion: string;
  detalle?: (dato: T) => string | Promise<string>;
}

export async function conPermiso<T>(
  permiso: (rol: Rol) => boolean,
  fn: (u: UsuarioSesion) => Promise<T>,
  nota?: Nota<T>,
): Promise<Resultado<T>> {
  try {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return { ok: false, error: "Su sesión terminó. Vuelva a iniciar sesión." };
    if (!permiso(usuario.rol)) return { ok: false, error: "Su usuario no tiene permiso para esta acción." };
    const dato = await fn(usuario);
    if (nota && !(typeof dato === "object" && dato !== null && reenviados.has(dato))) {
      // El cambio ya quedó guardado: un fallo al describirlo no debe convertirse en un error para el usuario.
      let detalle = "";
      try {
        detalle = nota.detalle ? await nota.detalle(dato) : "";
      } catch (e) {
        console.error("[actividad]", e);
      }
      await anotar(usuario, nota.accion, detalle);
    }
    return { ok: true, dato };
  } catch (e) {
    if (e instanceof ErrorDeAccion) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Revise los datos del formulario." };
    if (codigoPrisma(e) === "P2025") {
      // Pasa si otra persona lo cambió mientras se editaba (revisión distinta) o si ya no existe.
      return { ok: false, error: "El registro cambió o ya no existe. Recargue la página e intente de nuevo." };
    }
    console.error("[acción]", e);
    return { ok: false, error: "No se pudo guardar. Intente de nuevo." };
  }
}

/** Ejecuta una escritura y traduce el error de "valor repetido" a un mensaje claro. */
export async function sinRepetidos<T>(escritura: () => Promise<T>, mensaje: string): Promise<T> {
  try {
    return await escritura();
  } catch (e) {
    if (codigoPrisma(e) === "P2002") throw new ErrorDeAccion(mensaje);
    throw e;
  }
}

// Registros enviados desde el celular
// Cada registro del formulario diario lleva una clave (claveEnvio) que pone el celular. Si la señal se cae
// después de que el servidor guardó, el celular lo reenvía con la misma clave: se devuelve el que ya existe
// en vez de crear otro. Así no se duplican despachos ni novedades.

/** Registros devueltos porque ya existían: no se vuelven a anotar en la actividad. */
export const reenviados = new WeakSet<object>();
export function reenviado<T extends object>(dato: T): T {
  reenviados.add(dato);
  return dato;
}

export const claveEnvio = z.string().trim().min(8, "La clave del envío no es válida.").max(64, "La clave del envío no es válida.").optional();

/** El registro que ya se guardó con esta clave, o null. Debe ser de la misma mina. */
export async function yaEnviado<F extends { minaId: string }>(clave: string | undefined, minaId: string, buscar: (clave: string) => Promise<F | null>) {
  if (!clave) return null;
  const fila = await buscar(clave);
  if (fila && fila.minaId !== minaId) throw new ErrorDeAccion("Este envío no coincide con el registro que ya se había guardado.");
  return fila;
}

/** Crea el registro; si otro envío con la misma clave se guardó al mismo tiempo, devuelve ese. */
export async function crearUnaVez<F extends { minaId: string }>(
  clave: string | undefined,
  minaId: string,
  buscar: (clave: string) => Promise<F | null>,
  crear: () => Promise<F>,
): Promise<{ fila: F; repetido: boolean }> {
  try {
    return { fila: await crear(), repetido: false };
  } catch (e) {
    if (codigoPrisma(e) !== "P2002") throw e;
    const previa = await yaEnviado(clave, minaId, buscar);
    if (previa) return { fila: previa, repetido: true };
    throw e;
  }
}

export async function historialDe(entidad: mapa.EntidadRevisable, registroId: string) {
  return mapa.agruparHistorial(await db.cambioRegistro.findMany({ where: { entidad, registroId } }));
}

// Validaciones comunes

export const id = z.string().min(1, "Falta el identificador.");
export const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha no es válida.");
export const texto = (etiqueta: string, max = 200) =>
  z.string().trim().min(1, `Escriba ${etiqueta}.`).max(max, `${etiqueta} es demasiado largo.`);
export const motivo = z.string().trim().min(3, "Escriba el motivo de la corrección (mínimo 3 letras).").max(500);
export const entero = (etiqueta: string, max: number) =>
  z.number().int(`${etiqueta} debe ser un número entero.`).min(0, `${etiqueta} no puede ser negativo.`).max(max, `${etiqueta} es demasiado alto.`);
export const anioValido = z.number("El año no es válido.").int("El año no es válido.").min(2000, "El año no es válido.").max(2100, "El año no es válido.");
export const mesValido = z.number("El mes no es válido.").int("El mes no es válido.").min(1, "El mes no es válido.").max(12, "El mes no es válido.");
export const decimal = (etiqueta: string, max: number) =>
  z.number().min(0, `${etiqueta} no puede ser negativo.`).max(max, `${etiqueta} es demasiado alto.`);

export const TIPOS_CARBON = ORDEN_TIPOS_CARBON as [TipoCarbon, ...TipoCarbon[]];
export const ESTADOS_TRABAJADOR = ["BAJO_TIERRA", "SUPERFICIE", "INCAPACITADO", "REUBICADO", "RETIRADO"] as const;
export const ESTADOS_REQUERIMIENTO = ["PENDIENTE", "EN_CURSO", "CUMPLIDO", "POR_VERIFICAR"] as const;
export const ROLES = ["SUPERADMIN", "ADMIN", "VISUALIZADOR", "OPERADOR"] as const;

/** La fecha de un registro no puede ser futura ni de hace más de 60 días. */
export function validarFechaDeRegistro(valor: string) {
  const hoy = hoyEnColombia();
  if (valor > hoy) throw new ErrorDeAccion("La fecha no puede ser posterior a hoy.");
  const limite = new Date(Date.parse(hoy) - 60 * 86_400_000).toISOString().slice(0, 10);
  if (valor < limite) throw new ErrorDeAccion("Para registros de hace más de 60 días, hable con ingeniería.");
}
