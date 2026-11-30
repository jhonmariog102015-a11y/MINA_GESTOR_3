"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Building2, KeyRound, LogOut } from "lucide-react";
import { CambiarContrasenaDialog } from "@/components/contrasena-dialogs";
import { useSesion } from "@/lib/datos/sesion";
import { ETIQUETA_ROL, puedeEditarEmpresa } from "@/lib/permisos";
import { cerrarSesion } from "@/server/acciones-sesion";
import { LogoEmpresa } from "./logo-empresa";
import { Logotipo } from "./logotipo";
import { cn } from "@/lib/cn";
import { esActiva, navDeRol } from "./nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { usuario, rol } = useSesion();
  const items = navDeRol(rol);
  const [cambiarClave, setCambiarClave] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      {/* Riel lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-riel text-stone-100 lg:flex print:hidden">
        <Marca />
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 px-3 py-4">
          {items.map((n) => {
            const activa = esActiva(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={activa ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  activa
                    ? "bg-white/[0.07] text-white shadow-[inset_3px_0_0_var(--color-marca)]"
                    : "text-stone-400 hover:bg-white/5 hover:text-stone-100",
                )}
              >
                <n.icono className={cn("size-[18px]", activa && "text-marca")} aria-hidden />
                {n.etiqueta}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4 text-xs text-stone-400">
          <p className="font-display font-bold tracking-wide text-marca-claro">MINA GESTOR</p>
          <p className="mt-0.5">Gestión de producción, acopio, personal y regalías.</p>
        </div>
      </aside>

      {/* Barra superior */}
      <header className="sticky top-0 z-20 border-b border-linea bg-panel/90 backdrop-blur pt-[env(safe-area-inset-top)] print:hidden">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <div className="lg:hidden">
            <Marca compacta />
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
            {puedeEditarEmpresa(rol) && (
              <Link
                href="/empresa"
                aria-label="Datos de la empresa"
                className="grid size-9 place-items-center rounded-lg text-tinta-suave hover:bg-stone-100 hover:text-tinta lg:hidden"
              >
                <Building2 className="size-[18px]" aria-hidden />
              </Link>
            )}
            <div className="min-w-0 text-right leading-tight">
              <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
              <p className="truncate text-xs text-tinta-suave">{ETIQUETA_ROL[rol]}</p>
            </div>
            <button
              type="button"
              onClick={() => setCambiarClave(true)}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
              className="grid size-9 place-items-center rounded-lg text-tinta-suave hover:bg-stone-100 hover:text-tinta"
            >
              <KeyRound className="size-[18px]" aria-hidden />
            </button>
            <form
              action={async () => {
                await cerrarSesion();
                // Recarga completa (no navegación interna): así no queda en memoria nada del usuario que salió.
                window.location.replace("/");
              }}
            >
              <button
                type="submit"
                aria-label="Cerrar sesión"
                className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-tinta-suave hover:bg-stone-100 hover:text-tinta"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden sm:inline" aria-hidden>
                  Salir
                </span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-28 sm:px-6 lg:pb-10">{children}</main>
      {cambiarClave && <CambiarContrasenaDialog onClose={() => setCambiarClave(false)} />}

      {/* Barra inferior (celular) */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        <ul className="flex">
          {items.filter((n) => !n.soloEscritorio).map((n) => {
            const activa = esActiva(pathname, n.href);
            return (
              <li key={n.href} className="flex-1">
                <Link
                  href={n.href}
                  aria-current={activa ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                    activa ? "text-marca-fuerte" : "text-tinta-suave",
                  )}
                >
                  <n.icono className="size-5" aria-hidden />
                  {n.corta}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function Marca({ compacta }: { compacta?: boolean }) {
  const { rol } = useSesion();
  return (
    <Link href={rol === "OPERADOR" ? "/registro" : "/tablero"} className={cn("flex items-center gap-3", !compacta && "h-20 px-5")} aria-label="Ir al inicio">
      <LogoEmpresa className={compacta ? "size-9" : "size-11 rounded-xl"} />
      {compacta ? (
        <span className="hidden sm:block">
          <Logotipo conSubtitulo={false} className="text-[17px]" />
        </span>
      ) : (
        <Logotipo sobreOscuro className="text-[19px]" />
      )}
    </Link>
  );
}
