"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Fingerprint, KeyRound, X } from "lucide-react";
import { useSesion } from "@/lib/datos/sesion";
import { etiquetaRolDe } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { esActiva, type ItemNav } from "./nav";

/**
 * "Más" de la barra inferior del celular: las secciones que no caben en la barra (Empresa, Usuarios,
 * Actividad), el cambio de contraseña y la salida. Se abre como una hoja desde abajo.
 */
export function MenuMas({
  abierto,
  onClose,
  items,
  onCambiarClave,
  onHuella,
  salir,
}: {
  abierto: boolean;
  onClose: () => void;
  items: readonly ItemNav[];
  onCambiarClave: () => void;
  onHuella: () => void;
  salir: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const { usuario, rol } = useSesion();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label="Más opciones"
      className="mx-0 mt-auto mb-0 w-full max-w-none overscroll-contain rounded-t-2xl border-t border-linea bg-panel p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-xl backdrop:bg-black/40 lg:hidden"
    >
      <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-stone-300" />
      <div className="flex items-center justify-between gap-3 border-b border-linea py-3 pr-2 pl-4">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-riel text-sm font-bold text-marca-claro">
          {usuario.nombre
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0]!.toUpperCase())
            .join("")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{usuario.nombre}</p>
          <p className="truncate text-sm text-tinta-suave">{etiquetaRolDe(rol, usuario.minaId)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid size-11 place-items-center rounded-lg text-tinta-suave hover:bg-stone-100 hover:text-tinta"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {items.length > 0 && (
      <nav aria-label="Más secciones" className="px-2 py-2">
        {items.map((n) => {
          const activa = esActiva(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onClose}
              aria-current={activa ? "page" : undefined}
              className={cn(
                "flex h-12 items-center gap-3 rounded-lg px-3 text-base",
                activa ? "bg-stone-100 font-medium text-marca-fuerte" : "hover:bg-stone-50",
              )}
            >
              <n.icono className="size-5 text-tinta-suave" aria-hidden />
              <span className="flex-1">{n.etiqueta}</span>
              <ChevronRight className="size-4 text-tinta-suave" aria-hidden />
            </Link>
          );
        })}
      </nav>
      )}
      <div className={cn("px-2 py-2", items.length > 0 && "border-t border-linea")}>
        <button
          type="button"
          onClick={onHuella}
          className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-base text-tinta hover:bg-stone-50"
        >
          <Fingerprint className="size-5 text-tinta-suave" aria-hidden />
          Entrar con huella
        </button>
        <button
          type="button"
          onClick={onCambiarClave}
          className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-base text-tinta hover:bg-stone-50"
        >
          <KeyRound className="size-5 text-tinta-suave" aria-hidden />
          Cambiar contraseña
        </button>
        {salir}
      </div>
    </dialog>
  );
}
