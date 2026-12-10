"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Fingerprint } from "lucide-react";
import { WebAuthnAbortService, startAuthentication } from "@simplewebauthn/browser";
import { mensajeErrorHuella } from "@/lib/huella";
import { useHuellaDisponible } from "@/lib/use-huella";
import { cn } from "@/lib/cn";
import { empezarIngresoConHuella, terminarIngresoConHuella } from "@/server/acciones-llaves";
import { FOCO_OSCURO } from "./formulario-ingreso";

type Estado = "listo" | "esperando" | "fallo";

/**
 * "Entrar con huella" en la pantalla de inicio. Solo aparece si el navegador lo permite.
 * `principal`: el botón grande dorado (quien vuelve y ya activó la huella en este celular).
 * Mientras espera el dedo muestra el lector y "Cancelar"; si falla, dice qué hacer.
 */
export function BotonHuella({ principal = false, separador = true }: { principal?: boolean; separador?: boolean }) {
  const soportada = useHuellaDisponible();
  const [estado, setEstado] = useState<Estado>("listo");
  const [error, setError] = useState<string | null>(null);
  // Si el lector no responde en 15 s, se ofrece la contraseña (el botón de la pantalla se resalta solo).
  const [lento, setLento] = useState(false);
  useEffect(() => {
    if (estado !== "esperando") return;
    const t = window.setTimeout(() => setLento(true), 15_000);
    return () => {
      window.clearTimeout(t);
      setLento(false);
    };
  }, [estado]);

  if (!soportada) return null;

  async function entrar() {
    // Mientras el formulario está entrando con la contraseña, la huella espera.
    if (document.querySelector("form[data-entrando]")) return;
    setEstado("esperando");
    setError(null);
    try {
      const opciones = await empezarIngresoConHuella();
      if (!opciones.ok) {
        setError(opciones.error);
        return setEstado("fallo");
      }
      let respuesta;
      try {
        respuesta = await startAuthentication({ optionsJSON: opciones.dato });
      } catch (e) {
        const nombre = typeof e === "object" && e !== null && "name" in e ? String((e as { name: unknown }).name) : "";
        // Cancelar no es un error: vuelve al botón sin aviso.
        if (nombre === "AbortError") return setEstado("listo");
        setError(`${mensajeErrorHuella(e)} También puede entrar con la contraseña.`);
        return setEstado("fallo");
      }
      const r = await terminarIngresoConHuella(respuesta);
      if (!r.ok) {
        setError(r.error);
        return setEstado("fallo");
      }
      // Recarga completa: la aplicación arranca con la sesión nueva.
      window.location.assign(r.dato);
    } catch {
      setError("No hubo conexión con el servidor. Revise el internet e intente de nuevo.");
      setEstado("fallo");
    }
  }

  const linea = (
    <div className="flex items-center gap-3 text-[13px] text-stone-400" aria-hidden>
      <span className="h-px flex-1 bg-[#3a322a]" />o<span className="h-px flex-1 bg-[#3a322a]" />
    </div>
  );

  if (estado === "esperando") {
    return (
      <div className="flex flex-col items-center gap-3 pt-2" role="status" aria-live="polite" data-huella-lenta={lento || undefined}>
        <span className="grid size-24 place-items-center rounded-full border-[3px] border-marca-claro text-marca-claro shadow-[0_0_0_8px_rgb(226_194_122/0.15)]">
          <Fingerprint className="size-12" strokeWidth={1.6} aria-hidden />
        </span>
        <p className="text-[17px] font-semibold text-white">Ponga el dedo en el lector</p>
        <p className={cn("-mt-2 text-center text-sm", lento ? "text-marca-claro" : "text-stone-400")}>
          {lento ? "¿El lector no responde? Puede entrar con la contraseña." : "Esperando la huella…"}
        </p>
        <button
          type="button"
          onClick={() => WebAuthnAbortService.cancelCeremony()}
          className={cn("mt-2 h-[50px] w-full rounded-md border border-[#8c7a66] text-base font-semibold text-marca-claro", FOCO_OSCURO)}
        >
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      {separador && !principal && linea}
      {estado === "fallo" && error && (
        <p role="alert" className="flex gap-2 rounded-md bg-[#2e1a17] px-3 py-2.5 text-sm leading-5 text-[#ef9a8c]">
          <AlertTriangle className="mt-0.5 size-[18px] shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      )}
      <button
        type="button"
        onClick={entrar}
        className={cn(
          "flex items-center justify-center gap-2.5 rounded-md text-base",
          principal ? "h-14 bg-marca font-bold text-riel hover:bg-marca-hover" : "h-[50px] border border-[#8c7a66] font-semibold text-marca-claro hover:bg-white/5",
          // Apagado mientras se entra con la contraseña.
          "[body:has(form[data-entrando])_&]:pointer-events-none [body:has(form[data-entrando])_&]:opacity-45",
          FOCO_OSCURO,
        )}
      >
        <Fingerprint className="size-[22px]" aria-hidden />
        {estado === "fallo" ? "Intentar de nuevo" : "Entrar con huella"}
      </button>
    </div>
  );
}
