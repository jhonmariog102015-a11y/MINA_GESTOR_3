"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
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

/** Si hay señal (null mientras se pinta en el servidor). */
export function useEnLinea() {
  return useSyncExternalStore(suscribirSenal, () => navigator.onLine, () => null);
}

/**
 * Celular, sin señal: un aviso arriba de la página que dice de qué hora son los datos
 * y que lo registrado se guarda en el celular hasta que vuelva la señal.
 */
export function AvisoSinSenal({ registra }: { registra: boolean }) {
  const { actualizadoEn, actualizar, actualizando } = useDatos();
  const enLinea = useEnLinea();
  if (enLinea !== false) return null;
  const hora = new Date(actualizadoEn).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
  return (
    <div role="status" className="-mx-4 -mt-5 mb-5 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-0 lg:rounded-xl lg:border lg:border-amber-200">
      <p className="flex gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>Sin señal.</strong> Está viendo los datos de las {hora}.
          {registra && " Lo que registre se guarda en el celular y se envía solo cuando vuelva la señal."}
        </span>
      </p>
      <button
        type="button"
        onClick={() => actualizar()}
        disabled={actualizando}
        className="mt-2 ml-6 inline-flex h-11 items-center gap-2 rounded-lg border border-amber-700 px-3 font-semibold text-amber-900 disabled:opacity-60"
      >
        <RefreshCw className={cn("size-4", actualizando && "animate-spin")} aria-hidden /> Reintentar ahora
      </button>
    </div>
  );
}
