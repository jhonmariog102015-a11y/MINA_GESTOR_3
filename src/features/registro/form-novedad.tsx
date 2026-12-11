"use client";

import { useState } from "react";
import { porEnviar } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Segmented, Select, Textarea } from "@/components/ui/fields";
import { cn } from "@/lib/cn";
import { useDatos } from "@/lib/datos/store";
import { ORDEN_TIPOS_NOVEDAD, etiquetaTipoNovedad } from "@/lib/tipo-novedad";
import { fechaLarga } from "@/lib/fechas";
import type { TipoNovedad } from "@/lib/types";
import { BarraEnviar, CampoFecha, Falta, SelectMina, TURNOS, minaInicial, type PropsFormulario, type Turno } from "./campos";

/** Novedades de turno: lo que pasó en el turno (seguridad, gases, equipos…), aparte de la producción. */
export function FormNovedad({ minas, inicial, onEnviado }: PropsFormulario) {
  const datos = useDatos();
  const [minaId, setMinaId] = useState(() => minaInicial(minas, inicial).id);
  const [fecha, setFecha] = useState(datos.hoy);
  const [turno, setTurno] = useState<Turno>("1");
  // Sin tipo por defecto: si arrancara en "Seguridad", quien no lo cambia inflaría esas estadísticas.
  const [tipo, setTipo] = useState<TipoNovedad | "">("");
  const [descripcion, setDescripcion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];
  // Lo registrado y lo guardado en el celular sin enviar: así no se repite una novedad sin darse cuenta.
  const delDia = [
    ...datos.novedades,
    ...porEnviar(datos.pendientes).flatMap((p) => (p.tipo === "novedad" ? [{ ...p.entrada, id: p.id, pendiente: true }] : [])),
  ]
    .filter((n) => n.minaId === mina.id && n.fecha === fecha)
    .sort((a, b) => a.turno - b.turno);
  const valido = descripcion.trim().length >= 3 && tipo !== "";

  return (
    <Card className="p-4 sm:p-6 max-sm:border-t-0">
      <form
        className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8"
        onSubmit={async (e) => {
          e.preventDefault();
          if (tipo === "") return;
          setGuardando(true);
          const resultado = await datos.registrarOGuardar({
            tipo: "novedad",
            entrada: { minaId: mina.id, fecha, turno: Number(turno) as 1 | 2 | 3, tipo, descripcion: descripcion.trim() },
          });
          setGuardando(false);
          if (resultado !== "error") {
            onEnviado(`${mina.nombre}, turno ${turno} del ${fechaLarga(fecha)}: ${etiquetaTipoNovedad(tipo)}.`, resultado === "pendiente");
          }
        }}
      >
        <div className="grid gap-5">
        <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <CampoFecha valor={fecha} onChange={setFecha} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Turno</span>
            <Segmented grande etiqueta="Turno" valor={turno} onChange={setTurno} opciones={TURNOS.map((t) => ({ valor: t, etiqueta: `Turno ${t}` }))} />
          </div>
        </div>
        {/* Celular: los tipos como botones grandes, sin abrir una lista. */}
        <fieldset className="sm:hidden">
          <legend className="mb-2 text-sm font-medium">Tipo de novedad</legend>
          <div className="grid grid-cols-2 gap-2">
            {ORDEN_TIPOS_NOVEDAD.map((t) => (
              <label
                key={t}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center justify-center rounded-lg border px-2 py-1.5 text-center text-sm leading-tight font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-marca-fuerte",
                  tipo === t ? "border-tinta bg-tinta text-white" : "border-stone-300 bg-panel",
                )}
              >
                <input
                  type="radio"
                  name="tipo-novedad"
                  value={t}
                  aria-label={etiquetaTipoNovedad(t)}
                  checked={tipo === t}
                  onChange={() => setTipo(t)}
                  className="sr-only"
                />
                {etiquetaTipoNovedad(t)}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Computador: los tipos como fichas a la vista. */}
        <fieldset className="hidden lg:block">
          <legend className="mb-1.5 text-sm font-medium">Tipo de novedad</legend>
          <div className="flex flex-wrap gap-2">
            {ORDEN_TIPOS_NOVEDAD.map((t) => (
              <label
                key={t}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center rounded-lg border px-3.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca",
                  tipo === t ? "border-riel bg-riel text-white" : "border-borde-campo bg-panel hover:bg-stone-50",
                )}
              >
                <input type="radio" name="tipo-novedad-escritorio" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="sr-only" />
                {etiquetaTipoNovedad(t)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="max-sm:hidden lg:hidden">
        <Field etiqueta="Tipo de novedad">
          {(id) => (
            <Select id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoNovedad)} required>
              <option value="" disabled>
                Elija el tipo
              </option>
              {ORDEN_TIPOS_NOVEDAD.map((t) => (
                <option key={t} value={t}>
                  {etiquetaTipoNovedad(t)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        </div>
        </div>
        <div className="grid gap-5 lg:sticky lg:top-20">
        <Field etiqueta="¿Qué pasó?" ayuda="Queda en la pestaña Novedades de la mina.">
          {(id) => (
            <Textarea
              id={id}
              rows={4}
              className="lg:min-h-36"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              maxLength={1000}
              placeholder="Ej. Se dañó el malacate a media jornada; se reparó en dos horas."
              required
            />
          )}
        </Field>
        {delDia.length > 0 && (
          <div className="rounded-xl border border-linea p-3 text-sm">
            <p className="font-medium">Novedades ya registradas {fecha === datos.hoy ? "hoy" : `el ${fechaLarga(fecha)}`}</p>
            <ul className="mt-1.5 grid gap-1 text-tinta-suave">
              {delDia.map((n) => (
                <li key={n.id}>
                  Turno {n.turno} · {etiquetaTipoNovedad(n.tipo)}: {n.descripcion}
                  {"pendiente" in n && <span className="ml-1 text-aviso">(sin enviar)</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <BarraEnviar>
          <Falta items={[tipo === "" && "el tipo de novedad", descripcion.trim().length < 3 && "contar qué pasó"]} />
          <Button type="submit" tamano="lg" className="w-full" disabled={!valido || guardando}>
            {guardando ? "Guardando…" : `Enviar novedad del turno ${turno}`}
          </Button>
        </BarraEnviar>
        </div>
      </form>
    </Card>
  );
}
