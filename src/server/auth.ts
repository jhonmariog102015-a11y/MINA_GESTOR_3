import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import type { Rol, UsuarioSesion } from "@/lib/types";

/** Nombre de la cookie de sesión. El proxy solo revisa que exista; la validación real se hace aquí. */
export const COOKIE_SESION = "mg_sesion";
const DURACION_MS = 14 * 24 * 60 * 60 * 1000; // 14 días: cómodo para los encargados en el celular

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

// ── Protección contra intentos repetidos ──────────────────────────────
// Se cuenta por correo (adivinar la contraseña de una cuenta) y por dirección IP (probar una contraseña
// común contra muchos correos). Se guarda en la base para que no se pierda al reiniciar el servidor.
const MAX_FALLOS_CORREO = 5;
const MAX_FALLOS_IP = 20;
const BLOQUEO_MS = 10 * 60 * 1000;

/** IP de quien inicia sesión. En el hosting llega en x-forwarded-for, que pone el proxy de entrada. */
export async function ipDelCliente() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "desconocida";
}

async function estaBloqueado(claves: string[]) {
  const bloqueado = await db.intentoIngreso.findFirst({ where: { clave: { in: claves }, bloqueadoHasta: { gt: new Date() } } });
  return Boolean(bloqueado);
}

async function registrarFallo(clave: string, maximo: number) {
  const ahora = Date.now();
  const previo = await db.intentoIngreso.findUnique({ where: { clave } });
  // Los fallos viejos (de hace más de 10 minutos) no se suman: se empieza a contar de nuevo.
  const fallos = previo && ahora - previo.actualizado.getTime() < BLOQUEO_MS ? previo.fallos + 1 : 1;
  const bloquear = fallos >= maximo;
  const datos = { fallos: bloquear ? 0 : fallos, bloqueadoHasta: bloquear ? new Date(ahora + BLOQUEO_MS) : (previo?.bloqueadoHasta ?? null) };
  await db.intentoIngreso.upsert({ where: { clave }, create: { clave, ...datos }, update: datos });
}

// Hash de referencia para comparar aunque el correo no exista (evita revelar qué correos existen por el tiempo de respuesta).
const HASH_FALSO = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

export type ResultadoCredenciales =
  | { ok: true; usuarioId: string }
  | { ok: false; error: string };

export async function verificarCredenciales(emailCrudo: string, password: string): Promise<ResultadoCredenciales> {
  const email = emailCrudo.trim().toLowerCase();
  const claveCorreo = `correo:${email}`;
  const claveIp = `ip:${await ipDelCliente()}`;
  if (await estaBloqueado([claveCorreo, claveIp])) {
    return { ok: false, error: "Demasiados intentos fallidos. Espere 10 minutos e intente de nuevo." };
  }
  const usuario = await db.usuario.findUnique({ where: { email } });
  const valido = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_FALSO);
  // Un usuario desactivado recibe el mismo mensaje: así no se revela que la contraseña era correcta.
  if (!usuario || !valido || !usuario.activo) {
    await registrarFallo(claveCorreo, MAX_FALLOS_CORREO);
    await registrarFallo(claveIp, MAX_FALLOS_IP);
    return { ok: false, error: "Correo o contraseña incorrectos." };
  }
  await db.intentoIngreso.deleteMany({ where: { clave: claveCorreo } });
  return { ok: true, usuarioId: usuario.id };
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
  const claveCorreo = `correo:${usuario.email}`;
  if (await estaBloqueado([claveCorreo])) return "Demasiados intentos fallidos. Espere 10 minutos e intente de nuevo.";
  if (!(await bcrypt.compare(actual, usuario.passwordHash))) {
    await registrarFallo(claveCorreo, MAX_FALLOS_CORREO);
    return "La contraseña actual no es correcta.";
  }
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
