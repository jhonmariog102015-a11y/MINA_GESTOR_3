"use server";

import { redirect } from "next/navigation";
import { anotar } from "./actividad";
import { cerrarSesionActual, crearSesion, ipDelCliente, obtenerUsuarioActual, verificarCredenciales } from "./auth";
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
  if (!resultado.ok) {
    // Bloqueado: no se anota cada intento, para que nadie haga crecer el registro de actividad sin límite.
    if (resultado.bloqueado) return { error: resultado.error, email };
    await anotar(null, "Intento fallido de inicio de sesión", `Correo: ${email.slice(0, 120)} · IP: ${await ipDelCliente()}`);
    return { error: resultado.error, email };
  }

  await crearSesion(resultado.usuarioId);
  const usuario = await db.usuario.findUnique({ where: { id: resultado.usuarioId }, select: { id: true, nombre: true, rol: true } });
  if (usuario) await anotar(usuario, "Inicio de sesión", `IP: ${await ipDelCliente()}`);
  redirect(usuario?.rol === "OPERADOR" ? "/registro" : "/tablero");
}

/** Cierra la sesión. El navegador luego recarga la página completa para borrar de la memoria los datos cargados. */
export async function cerrarSesion() {
  const usuario = await obtenerUsuarioActual();
  if (usuario) await anotar(usuario, "Cierre de sesión");
  await cerrarSesionActual();
}
