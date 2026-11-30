"use client";

// Usuario de la sesión, que llega del servidor. El rol viene de la base de datos, no del navegador.

import { createContext, useContext } from "react";
import type { Rol, UsuarioSesion } from "@/lib/types";

const SesionContext = createContext<UsuarioSesion | null>(null);

export function SesionProvider({ usuario, children }: { usuario: UsuarioSesion; children: React.ReactNode }) {
  return <SesionContext.Provider value={usuario}>{children}</SesionContext.Provider>;
}

export function useSesion(): { usuario: UsuarioSesion; rol: Rol } {
  const usuario = useContext(SesionContext);
  if (!usuario) throw new Error("useSesion debe usarse dentro de <SesionProvider>");
  return { usuario, rol: usuario.rol };
}
