"use server";

import { z } from "zod";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { anotar } from "./actividad";
import { crearSesion, ipDelCliente, obtenerUsuarioActual } from "./auth";
import { db } from "./db";
import { ErrorLlave, guardarLlave, opcionesDeIngreso, opcionesDeRegistro, verificarIngresoConLlave } from "./llaves";
import type { Resultado } from "@/lib/resultado";
import type { UsuarioSesion } from "@/lib/types";

// Acciones de la huella (llaves de acceso). La lógica y las explicaciones están en llaves.ts.

export interface LlaveDeUsuario {
  id: string;
  nombre: string;
  /** Fechas ISO. */
  creada: string;
  ultimoUso: string | null;
}

const SIN_CONEXION = "No se pudo completar. Intente de nuevo.";

async function conSesion<T>(fn: (u: UsuarioSesion) => Promise<T>): Promise<Resultado<T>> {
  try {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return { ok: false, error: "Su sesión terminó. Vuelva a iniciar sesión." };
    return { ok: true, dato: await fn(usuario) };
  } catch (e) {
    if (e instanceof ErrorLlave) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: "La respuesta del aparato no es válida. Intente de nuevo." };
    console.error("[llaves]", e);
    return { ok: false, error: SIN_CONEXION };
  }
}

// Forma mínima de la respuesta del navegador; la librería revisa el resto (firmas, reto, dominio).
const respuestaBase = z
  .object({
    id: z.string().min(1).max(1400),
    rawId: z.string().min(1).max(1400),
    type: z.literal("public-key"),
    response: z.object({ clientDataJSON: z.string().max(10_000) }).passthrough(),
    clientExtensionResults: z.object({}).passthrough(),
  })
  .passthrough();
const respuestaRegistro = respuestaBase.extend({
  response: z.object({ clientDataJSON: z.string().max(10_000), attestationObject: z.string().max(100_000) }).passthrough(),
});
const respuestaIngreso = respuestaBase.extend({
  response: z
    .object({ clientDataJSON: z.string().max(10_000), authenticatorData: z.string().max(10_000), signature: z.string().max(10_000) })
    .passthrough(),
});

const aFila = (l: { id: string; nombre: string; creada: Date; ultimoUso: Date | null }): LlaveDeUsuario => ({
  id: l.id,
  nombre: l.nombre,
  creada: l.creada.toISOString(),
  ultimoUso: l.ultimoUso?.toISOString() ?? null,
});

/** Las llaves del usuario que tiene la sesión abierta, la más reciente primero. */
export async function misLlaves(): Promise<Resultado<LlaveDeUsuario[]>> {
  return conSesion(async (u) => {
    const filas = await db.llaveAcceso.findMany({ where: { usuarioId: u.id }, orderBy: { creada: "desc" } });
    return filas.map(aFila);
  });
}

export async function empezarActivarHuella(): Promise<Resultado<PublicKeyCredentialCreationOptionsJSON>> {
  return conSesion((u) => opcionesDeRegistro(u));
}

export async function terminarActivarHuella(respuesta: RegistrationResponseJSON): Promise<Resultado<LlaveDeUsuario[]>> {
  return conSesion(async (u) => {
    const r = respuestaRegistro.parse(respuesta) as unknown as RegistrationResponseJSON;
    const nombre = await guardarLlave(u, r);
    await anotar(u, "Activó la entrada con huella", nombre);
    const filas = await db.llaveAcceso.findMany({ where: { usuarioId: u.id }, orderBy: { creada: "desc" } });
    return filas.map(aFila);
  });
}

export async function quitarHuella(llaveId: string): Promise<Resultado<LlaveDeUsuario[]>> {
  return conSesion(async (u) => {
    const id = z.string().min(1).max(64).parse(llaveId);
    const llave = await db.llaveAcceso.findFirst({ where: { id, usuarioId: u.id } });
    if (!llave) throw new ErrorLlave("Ese aparato ya no tiene la huella activada.");
    await db.llaveAcceso.delete({ where: { id: llave.id } });
    await anotar(u, "Quitó la entrada con huella", llave.nombre);
    const filas = await db.llaveAcceso.findMany({ where: { usuarioId: u.id }, orderBy: { creada: "desc" } });
    return filas.map(aFila);
  });
}

// Inicio de sesión (sin sesión abierta)

export async function empezarIngresoConHuella(): Promise<Resultado<PublicKeyCredentialRequestOptionsJSON>> {
  try {
    return { ok: true, dato: await opcionesDeIngreso() };
  } catch (e) {
    console.error("[llaves]", e);
    return { ok: false, error: SIN_CONEXION };
  }
}

/** Revisa la huella y abre la sesión. Devuelve a dónde ir. */
export async function terminarIngresoConHuella(respuesta: AuthenticationResponseJSON): Promise<Resultado<string>> {
  try {
    const r = respuestaIngreso.safeParse(respuesta);
    if (!r.success) return { ok: false, error: "La respuesta del aparato no es válida. Intente de nuevo." };
    const resultado = await verificarIngresoConLlave(r.data as unknown as AuthenticationResponseJSON);
    if (!resultado.ok) {
      if (!resultado.bloqueado) await anotar(null, "Intento fallido de entrar con huella", `IP: ${await ipDelCliente()}`);
      return { ok: false, error: resultado.error };
    }
    await crearSesion(resultado.usuarioId);
    const usuario = await db.usuario.findUnique({ where: { id: resultado.usuarioId }, select: { id: true, nombre: true, rol: true } });
    if (usuario) await anotar(usuario, "Inicio de sesión con huella", `IP: ${await ipDelCliente()}`);
    return { ok: true, dato: usuario?.rol === "OPERADOR" ? "/registro" : "/tablero" };
  } catch (e) {
    console.error("[llaves]", e);
    return { ok: false, error: SIN_CONEXION };
  }
}
