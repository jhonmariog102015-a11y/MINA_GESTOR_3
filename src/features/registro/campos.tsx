"use client";

import { useId, useState } from "react";
import { CalendarDays, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FOCO, Field, Input, Select } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { NOMBRES_DIA, diaSemana, fechaConDia, fechaLarga, sumarDias } from "@/lib/fechas";
import type { Mina } from "@/lib/types";
import { EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";
import { cn } from "@/lib/cn";

/** Dice qué falta para poder enviar, en vez de dejar el botón apagado sin explicación. */
export function Falta({ items }: { items: (string | false)[] }) {
  const faltan = items.filter((x): x is string => Boolean(x));
  if (faltan.length === 0) return null;
  // Ayuda en gris, no error: el botón de enviar está apagado hasta que se complete, así que nunca hubo un intento fallido.
  return <p className="mb-2 text-sm text-tinta-suave">Para enviar, falta: {faltan.join("; ")}.</p>;
}

/** La mina con que arranca un formulario: la pedida en la dirección, si está en la lista, o la primera. */
export const minaInicial = (minas: Mina[], pedida: string | null) => minas.find((m) => m.id === pedida) ?? minas[0];

/** `motivo`: el de un turno sin producción, para proponerlo en el día siguiente de la misma mina en la ronda de la campana. */
export type PropsFormulario = { minas: Mina[]; inicial: string | null; onEnviado: (msg: string, pendiente: boolean, motivo?: string) => void };

export function SinMinas({ texto }: { texto: string }) {
  return <Card className="p-8 text-center text-sm text-tinta-suave">{texto}</Card>;
}

/**
 * En el celular el botón de enviar queda fijo abajo (encima de la barra de navegación, si la hay),
 * para no tener que bajar hasta el final del formulario.
 */
export function BarraEnviar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[var(--alto-barra,0px)] z-10 -mx-4 -mb-4 rounded-b-xl border-t border-linea bg-panel/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}

/** Con una sola mina no hay nada que elegir: el nombre ya está en el encabezado. */
export function SelectMina({ minas, valor, onChange }: { minas: Mina[]; valor: string; onChange: (v: string) => void }) {
  const datos = useDatos();
  if (minas.length === 1) return null;
  const codigo = (m: Mina | undefined) => datos.titulos.find((t) => t.id === m?.tituloId)?.codigo;
  const elegida = minas.find((m) => m.id === valor);
  return (
    <Field etiqueta="Mina">
      {(id) => (
        // El pico dentro del campo y la ficha del título al lado: la mina elegida no se confunde con su título.
        <span className="flex items-center gap-2.5">
          <span className="relative min-w-0 flex-1">
            <IconoMina className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
            <Select id={id} value={valor} onChange={(e) => onChange(e.target.value)} className="pl-9">
              {minas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} · título {codigo(m)}
                </option>
              ))}
            </Select>
          </span>
          <EtiquetaTitulo codigo={codigo(elegida)} pequena className="max-sm:hidden" />
        </span>
      )}
    </Field>
  );
}

/**
 * Fecha del registro. En computador casi siempre es hoy: se muestra escrita, con «Cambiar» para abrir el calendario,
 * en vez de un campo de fecha que hay que leer en formato dd/mm/aaaa.
 */
export function CampoFecha({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const { hoy } = useDatos();
  // En el celular casi siempre se registra hoy: la fecha va en una línea y el calendario solo sale con "Cambiar fecha".
  const [cambiando, setCambiando] = useState(false);
  // En el computador también: la fecha escrita, con «Cambiar» para abrir el calendario.
  const [abierto, setAbierto] = useState(false);
  const dia = NOMBRES_DIA[diaSemana(valor)].toLowerCase();
  const larga = fechaLarga(valor).replace(/ de \d{4}$/, "");
  const texto = valor === hoy ? `Hoy, ${fechaConDia(hoy)}` : valor === sumarDias(hoy, -1) ? `Ayer, ${fechaConDia(valor)}` : fechaLarga(valor);
  const campo = (
    <Field etiqueta="Fecha" ayuda={valor === hoy ? `Hoy, ${fechaLarga(hoy)}` : fechaLarga(valor)}>
      {(id) => (
        <Input id={id} type="date" value={valor} max={hoy} min={sumarDias(hoy, -60)} onChange={(e) => onChange(e.target.value)} required />
      )}
    </Field>
  );
  return (
    <>
      {/* Tableta: el campo de siempre. Computador: escrita, con el campo al tocar «Cambiar». */}
      <div className={cn("hidden sm:block", !abierto && "lg:hidden")}>{campo}</div>
      {!abierto && (
        <div className="hidden flex-col gap-1.5 lg:flex">
          <span className="text-sm font-medium">Fecha</span>
          <p className="flex h-11 items-center gap-3 text-[15px]">
            <span className="font-semibold">{texto}</span>
            <button
              type="button"
              onClick={() => setAbierto(true)}
              className={cn("rounded-md px-1 text-sm font-semibold text-marca-fuerte underline hover:bg-stone-100", FOCO)}
            >
              Cambiar
            </button>
          </p>
        </div>
      )}
      <div className="sm:hidden">
        {cambiando ? (
          campo
        ) : (
          <div className="-mx-4 flex min-h-12 items-center gap-2.5 border-b border-linea px-4 pb-3">
            <CalendarDays className="size-5 shrink-0 text-tinta-suave" aria-hidden />
            <p className="min-w-0 flex-1 text-[15px]">
              {valor === hoy ? (
                <>
                  <strong>Hoy</strong>, {dia} {larga}
                </>
              ) : (
                <strong>
                  {NOMBRES_DIA[diaSemana(valor)]} {larga}
                </strong>
              )}
            </p>
            <button type="button" onClick={() => setCambiando(true)} className={cn("min-h-11 shrink-0 rounded-md px-1 text-sm font-semibold text-marca-fuerte", FOCO)}>
              Cambiar fecha
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export type Turno = "1" | "2" | "3";
export const TURNOS: Turno[] = ["1", "2", "3"];

/** Contador con botones grandes, cómodo para el celular. */
export function Contador({
  etiqueta,
  valor,
  onChange,
  minimo = 0,
  ayuda,
  referencia,
}: {
  etiqueta: string;
  valor: number;
  onChange: (v: number) => void;
  minimo?: number;
  /** Línea gris bajo el contador, por ejemplo el último turno para cotejar. */
  ayuda?: string;
  /** Coches del último turno: si lo contado pasa del doble, se pide revisar (no bloquea). */
  referencia?: number;
}) {
  const idEtiqueta = useId();
  const idAyuda = useId();
  const muchos = referencia !== undefined && referencia > 0 && valor > referencia * 2;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium" id={idEtiqueta}>
        {etiqueta}
      </span>
      <div className="flex items-center gap-2" role="group" aria-labelledby={idEtiqueta}>
        <Button
          variante="secundario"
          tamano="lg"
          className="h-14! w-14 shrink-0 px-0!"
          aria-label={`Restar uno a ${etiqueta.toLowerCase()}`}
          onClick={() => onChange(Math.max(minimo, valor - 1))}
        >
          <Minus className="size-5" aria-hidden />
        </Button>
        <Input
          type="number"
          inputMode="numeric"
          min={minimo}
          aria-label={etiqueta}
          aria-describedby={ayuda ? idAyuda : undefined}
          // Vacío hasta que se cuente algo: un "0" de entrada parece un dato ya escrito.
          value={valor === 0 ? "" : valor}
          placeholder="0"
          onChange={(e) => onChange(Math.max(minimo, Number(e.target.value) || 0))}
          className="h-14 min-w-0 text-center text-lg font-semibold tabular-nums"
        />
        <Button variante="secundario" tamano="lg" className="h-14! w-14 shrink-0 px-0!" aria-label={`Sumar uno a ${etiqueta.toLowerCase()}`} onClick={() => onChange(valor + 1)}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </div>
      {(ayuda || muchos) && (
        <p id={idAyuda} className={cn("text-[13px] tabular-nums", muchos ? "font-medium text-aviso" : "text-tinta-suave")} aria-live="polite">
          {muchos ? `Es mucho más que el último turno (${referencia}). Revise antes de enviar.` : ayuda}
        </p>
      )}
    </div>
  );
}
