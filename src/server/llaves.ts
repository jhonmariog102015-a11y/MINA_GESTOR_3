import "server-only";
import { cookies, headers } from "next/headers";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { db } from "./db";
import { contarIntentoConLlave, descontarIntentoConLlave } from "./auth";
import { nombreAparato, sitioDe, type Sitio } from "./sitio-llaves";
import type { UsuarioSesion } from "@/lib/types";

// Llaves de acceso (passkeys, estándar WebAuthn): entrar con la huella o la cara del celular.
//
// Al activarla, el celular crea un par de llaves para esta página y guarda la privada; la huella solo la
// desbloquea y nunca sale del celular. Aquí se guarda la llave pública. Para entrar, el servidor manda un reto
// al azar, el celular lo firma después de leer la huella y el servidor revisa la firma con la llave pública.
//
// El reto se guarda en la base (tabla RetoAcceso) y se borra al usarlo: una firma copiada no sirve dos veces.
// La cookie solo dice cuál reto le tocó a este navegador.

const COOKIE_RETO = "mg_reto";
const VIGENCIA_RETO_MS = 5 * 60 * 1000;
const MAX_LLAVES_POR_USUARIO = 10;
const NOMBRE_SITIO = "Mina Gestor";

/** Error con un mensaje para mostrarle al usuario. */
export class ErrorLlave extends Error {}

async function sitioActual(): Promise<Sitio> {
  const h = await headers();
  return sitioDe({
    fijo: process.env.ORIGEN_PUBLICO,
    host: h.get("host"),
    hostReenviado: h.get("x-forwarded-host"),
    protoReenviado: h.get("x-forwarded-proto"),
  });
}

type TipoReto = "REGISTRO" | "INGRESO";

async function guardarReto(tipo: TipoReto, reto: string, usuarioId: string | null) {
  const ahora = Date.now();
  // Limpieza: los retos vencidos ya no sirven.
  await db.retoAcceso.deleteMany({ where: { expira: { lt: new Date(ahora) } } });
  const fila = await db.retoAcceso.create({ data: { tipo, reto, usuarioId, expira: new Date(ahora + VIGENCIA_RETO_MS) } });
  (await cookies()).set(COOKIE_RETO, fila.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: VIGENCIA_RETO_MS / 1000,
  });
}

/** El reto de este navegador, una sola vez: se borra al leerlo. null si no hay, venció o no corresponde. */
async function tomarReto(tipo: TipoReto, usuarioId: string | null): Promise<string | null> {
  const almacen = await cookies();
  const id = almacen.get(COOKIE_RETO)?.value;
  almacen.delete(COOKIE_RETO);
  if (!id) return null;
  const fila = await db.retoAcceso.findUnique({ where: { id } });
  // Si dos peticiones llegan con el mismo reto, solo la que logra borrarlo sigue.
  const { count } = await db.retoAcceso.deleteMany({ where: { id } });
  if (!fila || count !== 1) return null;
  if (fila.tipo !== tipo || fila.usuarioId !== usuarioId || fila.expira.getTime() < Date.now()) return null;
  return fila.reto;
}

const transportes = (texto: string) => (texto ? texto.split(",") : undefined) as AuthenticatorTransportFuture[] | undefined;
type AuthenticatorTransportFuture = NonNullable<RegistrationResponseJSON["response"]["transports"]>[number];

// Registro (con la sesión abierta)

export async function opcionesDeRegistro(usuario: UsuarioSesion): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const { rpID } = await sitioActual();
  const existentes = await db.llaveAcceso.findMany({ where: { usuarioId: usuario.id }, select: { credencialId: true, transportes: true } });
  if (existentes.length >= MAX_LLAVES_POR_USUARIO) {
    throw new ErrorLlave(`Ya tiene ${MAX_LLAVES_POR_USUARIO} aparatos con huella. Quite uno que ya no use para agregar otro.`);
  }
  const opciones = await generateRegistrationOptions({
    rpName: NOMBRE_SITIO,
    rpID,
    userName: usuario.email,
    userDisplayName: usuario.nombre,
    userID: new TextEncoder().encode(usuario.id),
    attestationType: "none",
    // Un aparato que ya tiene llave de este usuario no crea otra.
    excludeCredentials: existentes.map((l) => ({ id: l.credencialId, transports: transportes(l.transportes) })),
    // residentKey: el celular recuerda la cuenta, así que para entrar no hace falta escribir el correo.
    // userVerification: siempre pide la huella, la cara o el PIN del aparato (no basta con tenerlo en la mano).
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    preferredAuthenticatorType: "localDevice",
  });
  await guardarReto("REGISTRO", opciones.challenge, usuario.id);
  return opciones;
}

export async function guardarLlave(usuario: UsuarioSesion, respuesta: RegistrationResponseJSON): Promise<string> {
  const reto = await tomarReto("REGISTRO", usuario.id);
  if (!reto) throw new ErrorLlave("Se venció el tiempo para activar la huella. Intente de nuevo.");
  const { origen, rpID } = await sitioActual();
  let verificacion;
  try {
    verificacion = await verifyRegistrationResponse({
      response: respuesta,
      expectedChallenge: reto,
      expectedOrigin: origen,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch (e) {
    console.error("[llaves] registro rechazado:", e);
    throw new ErrorLlave("El aparato no pudo confirmar la huella. Intente de nuevo.");
  }
  if (!verificacion.verified) throw new ErrorLlave("El aparato no pudo confirmar la huella. Intente de nuevo.");
  const c = verificacion.registrationInfo.credential;
  const nombre = nombreAparato((await headers()).get("user-agent"));
  try {
    await db.llaveAcceso.create({
      data: {
        credencialId: c.id,
        usuarioId: usuario.id,
        clavePublica: new Uint8Array(c.publicKey),
        contador: c.counter,
        transportes: (c.transports ?? []).join(","),
        nombre,
      },
    });
  } catch (e) {
    if ((e as { code?: unknown })?.code === "P2002") throw new ErrorLlave("Este aparato ya tiene la huella activada.");
    throw e;
  }
  return nombre;
}

// Ingreso (sin sesión)

export async function opcionesDeIngreso(): Promise<PublicKeyCredentialRequestOptionsJSON> {
  const { rpID } = await sitioActual();
  // Sin allowCredentials: el celular ofrece las cuentas que tiene guardadas para esta página.
  const opciones = await generateAuthenticationOptions({ rpID, userVerification: "required" });
  await guardarReto("INGRESO", opciones.challenge, null);
  return opciones;
}

export type ResultadoIngresoLlave = { ok: true; usuarioId: string } | { ok: false; error: string; bloqueado?: boolean };

const NO_SIRVE = "Esta huella no está activada en Mina Gestor. Entre con su correo y contraseña, y actívela con el botón de la huella.";

export async function verificarIngresoConLlave(respuesta: AuthenticationResponseJSON): Promise<ResultadoIngresoLlave> {
  const bloqueo = await contarIntentoConLlave();
  if (bloqueo) return { ok: false, error: bloqueo, bloqueado: true };
  const reto = await tomarReto("INGRESO", null);
  if (!reto) return { ok: false, error: "Se venció el tiempo para usar la huella. Intente de nuevo." };

  const llave = await db.llaveAcceso.findUnique({ where: { credencialId: respuesta.id }, include: { usuario: { select: { activo: true } } } });
  // Un usuario desactivado recibe el mismo mensaje que una llave desconocida.
  if (!llave || !llave.usuario.activo) return { ok: false, error: NO_SIRVE };

  const { origen, rpID } = await sitioActual();
  let verificacion;
  try {
    verificacion = await verifyAuthenticationResponse({
      response: respuesta,
      expectedChallenge: reto,
      expectedOrigin: origen,
      expectedRPID: rpID,
      credential: {
        id: llave.credencialId,
        publicKey: new Uint8Array(llave.clavePublica),
        counter: llave.contador,
        transports: transportes(llave.transportes),
      },
      requireUserVerification: true,
    });
  } catch (e) {
    console.error("[llaves] ingreso rechazado:", e);
    return { ok: false, error: "No se pudo confirmar la huella. Intente de nuevo o entre con su contraseña." };
  }
  if (!verificacion.verified) return { ok: false, error: "No se pudo confirmar la huella. Intente de nuevo o entre con su contraseña." };

  await db.llaveAcceso.update({
    where: { id: llave.id },
    data: { contador: verificacion.authenticationInfo.newCounter, ultimoUso: new Date() },
  });
  await descontarIntentoConLlave();
  return { ok: true, usuarioId: llave.usuarioId };
}
