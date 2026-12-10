"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useDatos } from "@/lib/datos/store";
import { cn } from "@/lib/cn";

/** "Hace 3 min", "hace 1 h"… a partir de una hora en milisegundos. */
function haceCuanto(desde: number, ahora: number): string {
  const min = Math.floor((ahora - desde) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return `hace ${h} h`;
}

/**
 * Cuándo llegaron los datos por última vez, con un botón para pedirlos de nuevo.
 * Los datos también se actualizan solos (ver DatosProvider).
 */
export function Actualizado({ className }: { className?: string }) {
  const { actualizar, actualizando, actualizadoEn } = useDatos();
  // La hora se lee solo en el navegador: en el servidor no hay "ahora" que coincida.
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => {
    const tic = () => setAhora(Date.now());
    const inicial = window.setTimeout(tic, 0);
    const reloj = window.setInterval(tic, 30_000);
    return () => {
      window.clearTimeout(inicial);
      window.clearInterval(reloj);
    };
  }, [actualizadoEn]);

  const texto = actualizando ? "Actualizando…" : ahora === null ? "Actualizar" : `Actualizado ${haceCuanto(actualizadoEn, ahora)}`;
  return (
    <button
      type="button"
      onClick={() => void actualizar()}
      disabled={actualizando}
      title="Traer lo que se ha registrado desde que abrió la página"
      aria-label={`${texto}. Toque para actualizar los datos.`}
      className={cn(
        "flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs text-stone-300 hover:bg-white/10 hover:text-white disabled:opacity-70",
        className,
      )}
    >
      <RefreshCw className={cn("size-5 sm:size-4", actualizando && "animate-spin")} aria-hidden />
      <span className="hidden sm:inline" aria-hidden>
        {texto}
      </span>
    </button>
  );
}
