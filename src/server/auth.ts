import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { ipDeCabeceras, proxiesDeConfianza } from "./ip-cliente";
import type { Rol, UsuarioSesion } from "@/lib/types";

/** Nombre de la cookie de sesión. El proxy solo revisa que exista; la validación real se hace aquí. */
export const COOKIE_SESION = "mg_sesion";
const DURACION_MS = 14 * 24 * 60 * 60 * 1000; // 14 días: cómodo para los encargados en el celular

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

// Protección contra intentos repetidos
// Se cuenta por correo y dirección IP juntos (adivinar la contraseña de una cuenta desde un lugar), por IP
// (probar una contraseña común contra muchos correos) y por correo desde cualquier IP, con un tope más alto
// (adivinar desde muchas IP). Así, quien conoce un correo no puede bloquear al dueño con 5 intentos desde su
// propia IP. Se guarda en la base para que no se pierda al reiniciar el servidor.
//
// Cada intento se cuenta ANTES de comparar la contraseña y con un incremento atómico: varias peticiones a la
// vez reciben números distintos, y solo las que quedan dentro del límite llegan a probar la contraseña.
const MAX_INTENTOS_CORREO_IP = 5;
const MAX_INTENTOS_IP = 20;
const MAX_INTENTOS_CORREO = 50;
const BLOQUEO_MS = 10 * 60 * 1000;

/** IP de quien inicia sesión, leída desde el final de x-forwarded-for (ver ip-cliente.ts). */
export async function ipDelCliente() {
  const h = await headers();
  return ipDeCabeceras(h.get("x-forwarded-for"), h.get("x-real-ip"), proxiesDeConfianza(process.env.PROXIES_DE_CONFIANZA));
}

/** Hasta cuándo está bloqueada la clave más bloqueada, o null si ninguna lo está. */
async function bloqueadoHasta(claves: string[]): Promise<Date | null> {
  const fila = await db.intentoIngreso.findFirst({
    where: { clave: { in: claves }, bloqueadoHasta: { gt: new Date() } },
    orderBy: { bloqueadoHasta: "desc" },
  });
  return fila?.bloqueadoHasta ?? null;
}

async function estaBloqueado(claves: string[]) {
  return (await bloqueadoHasta(claves)) !== null;
}

/**
 * Suma un intento a la clave y dice si pasó el límite (en ese caso la bloquea por 10 minutos).
 * Los intentos de hace más de 10 minutos no cuentan: el contador vuelve a cero.
 */
async function contarIntento(clave: string, maximo: number): Promise<boolean> {
  return (await contarIntentoConResto(clave, maximo)).bloqueado;
}

/** Como contarIntento, y además cuántos intentos le quedan a la clave antes del bloqueo. */
async function contarIntentoConResto(clave: string, maximo: number): Promise<{ bloqueado: boolean; restantes: number }> {
  const ahora = Date.now();
  await db.intentoIngreso.updateMany({
    where: {
      clave,
      actualizado: { lt: new Date(ahora - BLOQUEO_MS) },
      OR: [{ bloqueadoHasta: null }, { bloqueadoHasta: { lt: new Date(ahora) } }],
    },
    data: { fallos: 0 },
  });
  let fila;
  try {
    fila = await db.intentoIngreso.upsert({ where: { clave }, create: { clave, fallos: 1 }, update: { fallos: { increment: 1 } } });
  } catch (e) {
    // En MySQL Prisma busca y después crea: si dos intentos crean la fila a la vez, el segundo suma sobre la del primero.
    if ((e as { code?: unknown })?.code !== "P2002") throw e;
    fila = await db.intentoIngreso.update({ where: { clave }, data: { fallos: { increment: 1 } } });
  }
  if (fila.fallos <= maximo) return { bloqueado: false, restantes: maximo - fila.fallos };
  await db.intentoIngreso.update({ where: { clave }, data: { bloqueadoHasta: new Date(ahora + BLOQUEO_MS) } });
  return { bloqueado: true, restantes: 0 };
}

/** Cuenta el intento en todas las claves: si alguna pasó su límite, y lo mínimo que les queda. */
async function contarIntentos(limites: [clave: string, maximo: number][]) {
  let bloqueado = false;
  let restantes = Infinity;
  for (const [clave, maximo] of limites) {
    const r = await contarIntentoConResto(clave, maximo);
    if (r.bloqueado) bloqueado = true;
    restantes = Math.min(restantes, r.restantes);
  }
  return { bloqueado, restantes };
}

/** Un intento que salió bien no cuenta como fallo. */
async function descontarIntento(clave: string) {
  await db.intentoIngreso.updateMany({ where: { clave, fallos: { gt: 0 } }, data: { fallos: { decrement: 1 } } });
}

const MENSAJE_BLOQUEO = "Demasiados intentos fallidos. Espere 10 minutos e intente de nuevo.";

// Hash de referencia para comparar aunque el correo no exista (evita revelar qué correos existen por el tiempo de respuesta).
const HASH_FALSO = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

/**
 * Los intentos que quedan y la hora de fin del bloqueo se cuentan igual exista o no el correo,
 * así que mostrarlos no revela qué correos existen.
 */
export type ResultadoCredenciales =
  | { ok: true; usuarioId: string }
  | { ok: false; error: string; bloqueado: boolean; hasta?: string; intentosRestantes?: number };

export async function verificarCredenciales(emailCrudo: string, password: string): Promise<ResultadoCredenciales> {
  const email = emailCrudo.trim().toLowerCase();
  const ip = await ipDelCliente();
  const claveCorreoIp = `correo-ip:${email}|${ip}`;
  const claveCorreo = `correo:${email}`;
  const claveIp = `ip:${ip}`;
  const bloqueo = (hasta: Date) => ({ ok: false as const, error: MENSAJE_BLOQUEO, bloqueado: true, hasta: hasta.toISOString() });
  const hastaPrevio = await bloqueadoHasta([claveCorreoIp, claveCorreo, claveIp]);
  if (hastaPrevio) return bloqueo(hastaPrevio);
  const intento = await contarIntentos([
    [claveCorreoIp, MAX_INTENTOS_CORREO_IP],
    [claveIp, MAX_INTENTOS_IP],
    [claveCorreo, MAX_INTENTOS_CORREO],
  ]);
  if (intento.bloqueado) return bloqueo((await bloqueadoHasta([claveCorreoIp, claveCorreo, claveIp])) ?? new Date(Date.now() + BLOQUEO_MS));
  const usuario = await db.usuario.findUnique({ where: { email } });
  const valido = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_FALSO);
  // Un usuario desactivado recibe el mismo mensaje: así no se revela que la contraseña era correcta.
  if (!usuario || !valido || !usuario.activo) {
    return { ok: false, error: "Correo o contraseña incorrectos.", bloqueado: false, intentosRestantes: intento.restantes };
  }
  await db.intentoIngreso.deleteMany({ where: { clave: { in: [claveCorreoIp, claveCorreo] } } });
  await descontarIntento(claveIp);
  // Limpieza: los contadores viejos sin bloqueo vigente ya no sirven y solo ocupan espacio.
  await db.intentoIngreso.deleteMany({
    where: { actualizado: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) }, OR: [{ bloqueadoHasta: null }, { bloqueadoHasta: { lt: new Date() } }] },
  });
  return { ok: true, usuarioId: usuario.id };
}

/**
 * Cuenta un intento de entrar con huella desde la IP actual, con el mismo tope que las contraseñas (comparten
 * el contador "ip:"). Devuelve un mensaje si la IP está bloqueada, o null si puede intentar.
 */
export async function contarIntentoConLlave(): Promise<string | null> {
  const claveIp = `ip:${await ipDelCliente()}`;
  if (await estaBloqueado([claveIp])) return MENSAJE_BLOQUEO;
  if (await contarIntento(claveIp, MAX_INTENTOS_IP)) return MENSAJE_BLOQUEO;
  return null;
}

/** Entrar con huella salió bien: ese intento no cuenta como fallo. */
export async function descontarIntentoConLlave() {
  await descontarIntento(`ip:${await ipDelCliente()}`);
}

/** Crea la sesión en la base de datos y guarda el token en una cookie httpOnly. */
export async function crearSesion(usuarioId: string) {
  const token = randomBytes(32).toString("base64url");
  const expira = new Date(Date.now() + DURACION_MS);
  // Limpieza: las sesiones vencidas ya no sirven y solo ocupan espacio.
  await db.sesion.deleteMany({ where: { expira: { lt: new Date() } } });
  await db.sesion.create({ data: { tokenHash: hashToken(token), usuarioId, expira } });
  await db.usuario.update({ where: { id: usuarioId }, data: { ultimoIngreso: new Date() } });
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expira,
  });
}

/**
 * Usuario de la sesión actual, o null si no hay sesión válida.
 * Es la única puerta de entrada a la identidad del usuario: páginas y acciones la usan siempre.
 */
export async function obtenerUsuarioActual(): Promise<UsuarioSesion | null> {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return null;
  const sesion = await db.sesion.findUnique({ where: { tokenHash: hashToken(token) }, include: { usuario: true } });
  if (!sesion || sesion.expira.getTime() < Date.now() || !sesion.usuario.activo) return null;
  const u = sesion.usuario;
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol as Rol, cargo: u.cargo, minaId: u.minaId };
}

/**
 * Cambia la contraseña del propio usuario: exige la actual (con el mismo límite de intentos que el inicio
 * de sesión) y cierra las demás sesiones abiertas, por si alguien más conocía la contraseña vieja.
 */
export async function cambiarContrasenaPropia(usuarioId: string, actual: string, nueva: string): Promise<string | null> {
  const usuario = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!usuario) return "Su sesión terminó. Vuelva a iniciar sesión.";
  const claveCambio = `cambio:${usuario.id}`;
  if (await estaBloqueado([claveCambio])) return MENSAJE_BLOQUEO;
  if (await contarIntento(claveCambio, MAX_INTENTOS_CORREO_IP)) return MENSAJE_BLOQUEO;
  if (!(await bcrypt.compare(actual, usuario.passwordHash))) return "La contraseña actual no es correcta.";
  await db.intentoIngreso.deleteMany({ where: { clave: claveCambio } });
  if (await bcrypt.compare(nueva, usuario.passwordHash)) return "La contraseña nueva debe ser distinta de la actual.";
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  await db.$transaction([
    db.usuario.update({ where: { id: usuarioId }, data: { passwordHash: await hashPassword(nueva) } }),
    db.sesion.deleteMany({ where: { usuarioId, ...(token ? { tokenHash: { not: hashToken(token) } } : {}) } }),
  ]);
  return null;
}

/** Borra la sesión actual (en la base y en la cookie). */
export async function cerrarSesionActual() {
  const almacen = await cookies();
  const token = almacen.get(COOKIE_SESION)?.value;
  if (token) await db.sesion.deleteMany({ where: { tokenHash: hashToken(token) } });
  almacen.delete(COOKIE_SESION);
}
