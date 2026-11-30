"use server";

import { redirect } from "next/navigation";
import { cerrarSesionActual, crearSesion, verificarCredenciales } from "./auth";
import { db } from "./db";

export interface EstadoIngreso {
  error?: string;
  email?: string;
}

export async function iniciarSesion(_previo: EstadoIngreso, formData: FormData): Promise<EstadoIngreso> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Escriba su correo y su contraseña.", email };

  const resultado = await verificarCredenciales(email, password);
  if (!resultado.ok) return { error: resultado.error, email };

  await crearSesion(resultado.usuarioId);
  const usuario = await db.usuario.findUnique({ where: { id: resultado.usuarioId }, select: { rol: true } });
  redirect(usuario?.rol === "OPERADOR" ? "/registro" : "/tablero");
}

/** Cierra la sesión. El navegador luego recarga la página completa para borrar de la memoria los datos cargados. */
export async function cerrarSesion() {
  await cerrarSesionActual();
}
