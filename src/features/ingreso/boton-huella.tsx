"use client";

import { useState } from "react";
import { Fingerprint } from "lucide-react";
import { startAuthentication } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/button";
import { mensajeErrorHuella } from "@/lib/huella";
import { useHuellaDisponible } from "@/lib/use-huella";
import { empezarIngresoConHuella, terminarIngresoConHuella } from "@/server/acciones-llaves";

/** "Entrar con huella" en la pantalla de inicio. Solo aparece si el navegador lo permite. */
export function BotonHuella() {
  const soportada = useHuellaDisponible();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!soportada) return null;

  async function entrar() {
    setOcupado(true);
    setError(null);
    try {
      const opciones = await empezarIngresoConHuella();
      if (!opciones.ok) return setError(opciones.error);
      let respuesta;
      try {
        respuesta = await startAuthentication({ optionsJSON: opciones.dato });
      } catch (e) {
        return setError(mensajeErrorHuella(e));
      }
      const r = await terminarIngresoConHuella(respuesta);
      if (!r.ok) return setError(r.error);
      // Recarga completa: la aplicación arranca con la sesión nueva.
      window.location.assign(r.dato);
      return;
    } catch {
      setError("No hubo conexión con el servidor. Revise el internet e intente de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex items-center gap-3 text-xs text-tinta-suave" aria-hidden>
        <span className="h-px flex-1 bg-linea" />o<span className="h-px flex-1 bg-linea" />
      </div>
      <Button variante="secundario" tamano="lg" onClick={entrar} disabled={ocupado}>
        <Fingerprint className="size-5" aria-hidden />
        {ocupado ? "Esperando la huella…" : "Entrar con huella"}
      </Button>
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
}
