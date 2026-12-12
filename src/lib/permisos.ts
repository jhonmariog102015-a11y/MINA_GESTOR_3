import type { Rol } from "@/lib/types";

export const ETIQUETA_ROL: Record<Rol, string> = {
  SUPERADMIN: "Superadministrador",
  ADMIN: "Administrador",
  VISUALIZADOR: "Solo consulta",
  OPERADOR: "Encargado de mina o de acopio",
};

/** Nombre del rol de una persona: el encargado se nombra como se dice en la mina (de mina o de acopio). */
export function etiquetaRolDe(rol: Rol, minaId: string | null | undefined): string {
  if (rol !== "OPERADOR") return ETIQUETA_ROL[rol];
  return minaId ? "Encargado de mina" : "Encargado de acopio";
}

export const DESCRIPCION_ROL: Record<Rol, string> = {
  SUPERADMIN: "Ve y modifica todo, incluidos los usuarios.",
  ADMIN: "Administra títulos, minas, personal y regalías.",
  VISUALIZADOR: "Consulta todo desde el celular o el computador, sin poder modificar nada.",
  OPERADOR: "Solo ve el formulario de registro diario de su mina o del acopio.",
};

export const puedeEditar = (rol: Rol) => rol === "SUPERADMIN" || rol === "ADMIN";
export const puedeRegistrar = (rol: Rol) => rol !== "VISUALIZADOR";
export const puedeConsultar = (rol: Rol) => rol !== "OPERADOR";
export const puedeGestionarUsuarios = puedeEditar;
/** Corregir registros (sube su número de revisión). */
export const puedeCorregir = puedeEditar;
/** La meta de producción la configuran el administrador y el superadministrador. */
export const puedeEditarMeta = puedeEditar;
/** Subir la nómina y ajustar el margen: administrador y superadministrador. */
export const puedeGestionarNomina = puedeEditar;
/** Ver nómina, márgenes y metas: todos menos los encargados de registro. */
export const puedeVerFinanzas = puedeConsultar;
/** Datos de la empresa y logo. */
export const puedeEditarEmpresa = puedeEditar;
/** Registrar requerimientos de la ANM y cambiar su estado. */
export const puedeGestionarRequerimientos = puedeEditar;
/** Registro de actividad: quién entró y quién cambió qué. */
export const puedeVerActividad = puedeGestionarUsuarios;
/** Ajustar el precio base UPME de liquidación de regalías. */
export const puedeEditarPrecioBase = puedeEditar;
/**
 * Observaciones de los trabajadores: pueden traer datos de salud (restricciones médicas), sensibles según la
 * Ley 1581 de 2012. Solo las ven y editan el administrador y el superadministrador (decisión del 5-dic-2026).
 */
export const puedeVerObservacionesTrabajador = puedeEditar;
