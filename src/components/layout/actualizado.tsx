"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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

function suscribirSenal(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

/**
 * "Actualizado 8:05 a. m." bajo el título, para el celular (donde la barra solo muestra el ícono).
 * Sin señal dice de qué hora son los datos que se ven. Solo se pinta en el navegador.
 */
export function LineaActualizado({ className, enBarra }: { className?: string; enBarra?: boolean }) {
  const { actualizadoEn } = useDatos();
  const enLinea = useSyncExternalStore(suscribirSenal, () => navigator.onLine, () => null);
  if (enLinea === null) return null;
  const hora = new Date(actualizadoEn).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
  return (
    <span
      className={cn(
        "block",
        enBarra ? "text-xs" : "text-[13px]",
        enLinea ? (enBarra ? "text-marca-claro" : "text-tinta-suave") : enBarra ? "font-medium text-amber-300" : "font-medium text-amber-800",
        className,
      )}
    >
      {enLinea ? `${enBarra ? "actualizado" : "Actualizado"} ${hora}` : `Sin señal · datos de las ${hora}`}
    </span>
  );
}
