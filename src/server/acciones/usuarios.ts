"use server";
// Usuarios y contraseñas.

import { z } from "zod";
import { db } from "../db";
import { cambiarContrasenaPropia, hashPassword } from "../auth";
import * as mapa from "../mapeo";
import { puedeGestionarUsuarios } from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type { EntradaUsuario } from "@/lib/entradas";
import type { Usuario } from "@/lib/types";
import { ErrorDeAccion, conPermiso, sinRepetidos, texto, ROLES } from "./comun";

// Usuarios

export async function crearUsuario(entrada: EntradaUsuario): Promise<Resultado<Usuario>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const d = z
      .object({
        nombre: texto("el nombre", 120),
        email: z.string().trim().toLowerCase().email("El correo no es válido."),
        rol: z.enum(ROLES),
        cargo: texto("el cargo", 120),
        minaId: z.string().optional(),
        password: contrasenaNueva,
      })
      .parse(entrada);
    if (d.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede crear otro superadministrador.");
    }
    const passwordHash = await hashPassword(d.password);
    const fila = await sinRepetidos(
      () =>
        db.usuario.create({
          data: {
            nombre: d.nombre,
            email: d.email,
            rol: d.rol,
            cargo: d.cargo,
            minaId: d.rol === "OPERADOR" && d.minaId ? d.minaId : null,
            passwordHash,
          },
        }),
      `Ya existe un usuario con el correo ${d.email}.`,
    );
    return mapa.aUsuario(fila);
  }, { accion: "Creó un usuario", detalle: (u) => `${u.nombre} (${u.email}), rol ${u.rol}` });
}

const contrasenaNueva = z
  .string()
  .min(10, "La contraseña debe tener al menos 10 caracteres.")
  .max(72, "La contraseña es demasiado larga (máximo 72 caracteres).");

/** Cualquier usuario cambia su propia contraseña. Sus otras sesiones abiertas se cierran. */
export async function cambiarMiContrasena(actual: string, nueva: string): Promise<Resultado<true>> {
  return conPermiso(
    () => true,
    async (u) => {
      const a = z.string().min(1, "Escriba su contraseña actual.").max(200).parse(actual);
      const n = contrasenaNueva.parse(nueva);
      const error = await cambiarContrasenaPropia(u.id, a, n);
      if (error) throw new ErrorDeAccion(error);
      return true as const;
    },
    { accion: "Cambió su contraseña" },
  );
}

/** El administrador asigna una contraseña nueva a otro usuario (por ejemplo, si la olvidó). Cierra todas sus sesiones. */
export async function restablecerContrasena(usuarioId: string, nueva: string): Promise<Resultado<true>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const n = contrasenaNueva.parse(nueva);
    if (usuarioId === u.id) throw new ErrorDeAccion("Para su propia contraseña use «Cambiar contraseña», arriba a la derecha.");
    const destino = await db.usuario.findUnique({ where: { id: usuarioId } });
    if (!destino) throw new ErrorDeAccion("El usuario no existe.");
    if (destino.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede cambiar a otro superadministrador.");
    }
    await db.$transaction([
      db.usuario.update({ where: { id: usuarioId }, data: { passwordHash: await hashPassword(n) } }),
      db.sesion.deleteMany({ where: { usuarioId } }),
      // Si estaba bloqueado por intentos fallidos, ya puede entrar con la nueva.
      db.intentoIngreso.deleteMany({ where: { clave: `correo:${destino.email}` } }),
    ]);
    return true as const;
  }, { accion: "Restableció la contraseña de otro usuario", detalle: async () => (await db.usuario.findUnique({ where: { id: usuarioId }, select: { nombre: true } }))?.nombre ?? usuarioId });
}

export async function cambiarActivoUsuario(usuarioId: string, activo: boolean): Promise<Resultado<Usuario>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const a = z.boolean().parse(activo);
    if (usuarioId === u.id) throw new ErrorDeAccion("No puede desactivar su propio usuario.");
    const destino = await db.usuario.findUnique({ where: { id: usuarioId } });
    if (!destino) throw new ErrorDeAccion("El usuario no existe.");
    if (destino.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede cambiar a otro superadministrador.");
    }
    const [fila] = await db.$transaction([
      db.usuario.update({ where: { id: usuarioId }, data: { activo: a } }),
      // Al desactivar, se cierran sus sesiones abiertas.
      ...(a ? [] : [db.sesion.deleteMany({ where: { usuarioId } })]),
    ]);
    return mapa.aUsuario(fila);
  }, { accion: "Cambió el acceso de un usuario", detalle: (u) => `${u.nombre}: ${u.activo ? "activado" : "desactivado"}` });
}
