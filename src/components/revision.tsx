"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { fechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/cn";
import type { Revisable } from "@/lib/types";

/** "Rev. 2": al tocarlo muestra quién creó y corrigió el registro. */
export function RevisionBadge({ registro, titulo }: { registro: Revisable; titulo: string }) {
  const [abierto, setAbierto] = useState(false);
  const corregido = registro.revision > 1;
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`Revisión ${registro.revision} de ${titulo}. Ver historial`}
        className={cn(
          "inline-flex h-6 items-center gap-1 rounded-full text-xs font-medium tabular-nums transition-colors",
          // Solo la corregida se destaca (dorado oscuro sobre crema); la primera es texto simple.
          corregido ? "bg-aviso-suave px-2 font-semibold text-aviso hover:bg-[#ebdfbf]" : "text-[13px] text-tinta-suave underline decoration-dotted underline-offset-2 hover:text-tinta hover:decoration-solid",
        )}
      >
        {corregido && <History className="size-3" aria-hidden />}
        Rev. {registro.revision}
      </button>
      <Dialog
        abierto={abierto}
        onClose={() => setAbierto(false)}
        titulo={`Historial · ${titulo}`}
        descripcion={`Revisión actual: ${registro.revision}`}
        pie={<Button variante="secundario" onClick={() => setAbierto(false)}>Cerrar</Button>}
      >
        <ol className="relative grid gap-4 border-l border-linea pl-5">
          {[...registro.historial].reverse().map((c) => (
            <li key={c.revision} className="relative">
              <span
                className={cn(
                  "absolute top-1 -left-[26px] size-3 rounded-full border-2 border-panel",
                  c.revision === registro.revision ? "bg-marca" : "bg-stone-300",
                )}
                aria-hidden
              />
              <p className="text-sm font-semibold">
                Revisión {c.revision} <span className="font-normal text-tinta-suave">· {fechaLarga(c.fecha)}</span>
              </p>
              <p className="text-sm text-tinta-suave">{c.usuario}</p>
              <p className="mt-1 text-sm">{c.descripcion}</p>
            </li>
          ))}
        </ol>
      </Dialog>
    </>
  );
}
