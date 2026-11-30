import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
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
// En memoria del proceso: suficiente para un solo servidor. Con varios servidores iría en la base de datos.
const intentos = new Map<string, { fallos: number; bloqueadoHasta: number }>();
const MAX_FALLOS = 5;
const BLOQUEO_MS = 10 * 60 * 1000;

function estaBloqueado(clave: string) {
  const i = intentos.get(clave);
  return Boolean(i && i.bloqueadoHasta > Date.now());
}

function registrarFallo(clave: string) {
  const i = intentos.get(clave) ?? { fallos: 0, bloqueadoHasta: 0 };
  i.fallos += 1;
  if (i.fallos >= MAX_FALLOS) {
    i.bloqueadoHasta = Date.now() + BLOQUEO_MS;
    i.fallos = 0;
  }
  intentos.set(clave, i);
}

// Hash de referencia para comparar aunque el correo no exista (evita revelar qué correos existen por el tiempo de respuesta).
const HASH_FALSO = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

export type ResultadoCredenciales =
  | { ok: true; usuarioId: string }
  | { ok: false; error: string };

export async function verificarCredenciales(emailCrudo: string, password: string): Promise<ResultadoCredenciales> {
  const email = emailCrudo.trim().toLowerCase();
  if (estaBloqueado(email)) {
    return { ok: false, error: "Demasiados intentos fallidos. Espere 10 minutos e intente de nuevo." };
  }
  const usuario = await db.usuario.findUnique({ where: { email } });
  const valido = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_FALSO);
  if (!usuario || !valido) {
    registrarFallo(email);
    return { ok: false, error: "Correo o contraseña incorrectos." };
  }
  if (!usuario.activo) {
    return { ok: false, error: "Este usuario está desactivado. Hable con el administrador." };
  }
  intentos.delete(email);
  return { ok: true, usuarioId: usuario.id };
}

/** Crea la sesión en la base de datos y guarda el token en una cookie httpOnly. */
export async function crearSesion(usuarioId: string) {
  const token = randomBytes(32).toString("base64url");
  const expira = new Date(Date.now() + DURACION_MS);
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

/** Borra la sesión actual (en la base y en la cookie). */
export async function cerrarSesionActual() {
  const almacen = await cookies();
  const token = almacen.get(COOKIE_SESION)?.value;
  if (token) await db.sesion.deleteMany({ where: { tokenHash: hashToken(token) } });
  almacen.delete(COOKIE_SESION);
}
