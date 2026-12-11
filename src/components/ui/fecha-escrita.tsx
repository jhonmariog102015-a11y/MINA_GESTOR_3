"use client";

import { useState } from "react";
import { Field, FOCO, Input } from "@/components/ui/fields";
import { fechaConDia } from "@/lib/fechas";
import { cn } from "@/lib/cn";

/**
 * Fecha escrita en español («lun 7 dic 2026 · Cambiar»), en vez del calendario del navegador que se lee
 * como 12/07/2026. Al tocar «Cambiar» aparece el calendario.
 */
export function FechaEscrita({
  etiqueta,
  valor,
  onChange,
  min,
  max,
  hoy,
}: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  hoy?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const texto = valor ? `${valor === hoy ? "Hoy, " : ""}${fechaConDia(valor)} ${valor.slice(0, 4)}` : "Sin fecha";
  if (abierto)
    return (
      <Field etiqueta={etiqueta}>
        {(id) => <Input id={id} type="date" autoFocus value={valor} min={min} max={max} onChange={(e) => onChange(e.target.value)} />}
      </Field>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{etiqueta}</span>
      <p className="flex min-h-11 items-center gap-3 text-[15px]">
        <span className="font-semibold">{texto}</span>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className={cn("min-h-9 rounded-md px-1 text-sm font-semibold text-marca-fuerte underline hover:bg-stone-100", FOCO)}
        >
          Cambiar
        </button>
      </p>
    </div>
  );
}
