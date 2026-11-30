import { Building2, ClipboardPenLine, FileSpreadsheet, History, LayoutDashboard, Mountain, Users, Wallet } from "lucide-react";
import {
  puedeConsultar,
  puedeEditarEmpresa,
  puedeGestionarUsuarios,
  puedeRegistrar,
  puedeVerActividad,
  puedeVerFinanzas,
} from "@/lib/permisos";
import type { Rol } from "@/lib/types";

/**
 * Menú principal. Los ítems con `soloEscritorio` no caben en la barra inferior del celular:
 * allí van dentro de "Más" (ver MenuMas), junto con la contraseña y la salida.
 */
export const NAV = [
  { href: "/tablero", etiqueta: "Tablero", corta: "Tablero", icono: LayoutDashboard, visible: puedeConsultar, soloEscritorio: false },
  { href: "/titulos", etiqueta: "Títulos y minas", corta: "Minas", icono: Mountain, visible: puedeConsultar, soloEscritorio: false },
  { href: "/registro", etiqueta: "Registro diario", corta: "Registro", icono: ClipboardPenLine, visible: puedeRegistrar, soloEscritorio: false },
  { href: "/regalias", etiqueta: "Regalías", corta: "Regalías", icono: FileSpreadsheet, visible: puedeConsultar, soloEscritorio: false },
  { href: "/margen", etiqueta: "Resumen y margen", corta: "Margen", icono: Wallet, visible: puedeVerFinanzas, soloEscritorio: false },
  { href: "/usuarios", etiqueta: "Usuarios", corta: "Usuarios", icono: Users, visible: puedeGestionarUsuarios, soloEscritorio: true },
  { href: "/empresa", etiqueta: "Empresa", corta: "Empresa", icono: Building2, visible: puedeEditarEmpresa, soloEscritorio: true },
  { href: "/actividad", etiqueta: "Actividad", corta: "Actividad", icono: History, visible: puedeVerActividad, soloEscritorio: true },
] as const;

export type ItemNav = (typeof NAV)[number];

export function navDeRol(rol: Rol): ItemNav[] {
  return NAV.filter((n) => n.visible(rol));
}

export function esActiva(pathname: string, href: string) {
  if (href === "/titulos") return pathname.startsWith("/titulos") || pathname.startsWith("/minas");
  return pathname === href || pathname.startsWith(`${href}/`);
}
